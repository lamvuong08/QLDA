import { runInTransaction } from '../../config/database.js';
import { fromSql, toSql } from '../appointments/appointment-time.js';
import { JOB_KIND } from './reminders.constants.js';
import { maskRecipient } from './reminders.mask.js';
import { createRemindersRepository } from './reminders.repository.js';

/**
 * QLDA-31 reminder worker (YC04). Every `pollIntervalSeconds` it sends the due EMAIL/SMS jobs of `nhaclich`:
 * - BOOKING_CONFIRMATION right after booking, APPOINTMENT_REMINDER 24 h before (both queued by QLDA-30);
 * - only for appointments still BOOKED; a reminder whose appointment already started is cancelled;
 * - a failed send is retried on the next scan, up to `maxAttempts`, then FAILED. Errors are stored as a
 *   short code only (no SMTP host, credentials or recipient in loi_gui or logs).
 */
export function createReminderWorker({ pool, channels, logger = console, clock = Date.now, pollIntervalSeconds = 60, maxAttempts = 3, batchSize = 20,
  repository = createRemindersRepository() }) {
  let timer = null, running = null;

  async function processJob(id) {
    return runInTransaction(pool, async db => {
      const job = await repository.claim(db, id);
      if (!job) return 'skipped';
      const appointment = job.appointment;
      let kind;
      try { kind = JSON.parse(job.noi_dung)?.kind; } catch { kind = undefined; }
      const cancel = async reason => { await repository.markCancelled(db, id, reason); return 'cancelled'; };
      if (!appointment || appointment.trang_thai !== 'BOOKED') return cancel('Lịch hẹn không còn ở trạng thái BOOKED');
      if (![JOB_KIND.CONFIRMATION, JOB_KIND.REMINDER].includes(kind)) {
        await repository.markAttemptFailed(db, id, true, 'INVALID_JOB');
        return 'failed';
      }
      if (kind === JOB_KIND.REMINDER && fromSql(appointment.ngay_gio_bat_dau) <= clock()) return cancel('Lịch hẹn đã bắt đầu');
      const channel = channels[job.kenh_gui];
      if (!channel) return 'skipped'; // channel not configured: leave PENDING for a worker that has it
      try {
        await channel.send({
          kind, recipient: job.nguoi_nhan, customerName: appointment.khach_ho_ten, serviceName: appointment.ten_hang_muc,
          staffName: appointment.nhanvien_ho_ten, appointmentCode: appointment.ma_lich_hen,
          startAt: appointment.ngay_gio_bat_dau, endAt: appointment.ngay_gio_ket_thuc,
        });
        await repository.markSent(db, id, toSql(clock()));
        logger.info(`[Nhắc lịch] Đã gửi ${kind} qua ${job.kenh_gui} tới ${maskRecipient(job.kenh_gui, job.nguoi_nhan)}.`);
        return 'sent';
      } catch (error) {
        const final = job.so_lan_thu + 1 >= maxAttempts;
        const code = String(error?.code ?? 'SEND_ERROR').slice(0, 50);
        await repository.markAttemptFailed(db, id, final, code);
        logger.error(`[Nhắc lịch] Gửi ${kind} qua ${job.kenh_gui} tới ${maskRecipient(job.kenh_gui, job.nguoi_nhan)} lỗi (${code})${final ? ', ngừng thử lại' : ', sẽ thử lại'}.`);
        return 'failed';
      }
    }, { readCommitted: true });
  }

  /** One scan. Concurrent calls share the running scan, so a slow SMTP never stacks scans. */
  function runOnce() {
    if (running) return running;
    running = (async () => {
      const summary = { sent: 0, failed: 0, cancelled: 0, skipped: 0 };
      try {
        for (const id of await repository.findDueIds(pool, toSql(clock()), batchSize)) {
          // Sequential sends keep SMTP/SMS load low; one job's error never stops the others.
          try { summary[await processJob(id)]++; } catch { summary.failed++; logger.error('[Nhắc lịch] Không xử lý được một công việc nhắc lịch.'); }
        }
      } catch { logger.error('[Nhắc lịch] Lượt quét thất bại (không đọc được hàng đợi).'); }
      finally { running = null; }
      return summary;
    })();
    return running;
  }

  return {
    runOnce,
    start() {
      if (timer) return;
      void runOnce();
      timer = setInterval(() => void runOnce(), pollIntervalSeconds * 1000);
      timer.unref?.();
    },
    async stop() {
      clearInterval(timer); timer = null;
      await running;
      for (const channel of Object.values(channels)) channel.close?.();
    },
  };
}
