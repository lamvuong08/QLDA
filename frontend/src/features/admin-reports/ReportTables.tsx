import { useEffect, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { displayDate } from '../booking/model';
import { InfoHint } from './ReportCharts';
import { formatFullRevenue, formatPercent, hasReportActivity, rankTopServices } from './reports';
import type { ReportSummary } from './reports';

const weeksPerPage = 10;

export function WeeklyBreakdownTable({ summary }: { summary: ReportSummary }) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [summary.from, summary.to]);

  const totalWeeks = summary.weeks.length;
  const totalPages = Math.max(1, Math.ceil(totalWeeks / weeksPerPage));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * weeksPerPage;
  const visibleWeeks = summary.weeks.slice(startIdx, startIdx + weeksPerPage);
  const { totals } = summary;

  return (
    <section className="admin-card report-weeks-card" aria-labelledby="report-weeks-heading">
      <header className="admin-card-header report-table-header">
        <div className="report-title-with-tip">
          <Heading level={2} id="report-weeks-heading" className="admin-card-title">Chi tiết theo tuần</Heading>
          <InfoHint text="Tổng hợp lịch hẹn, đơn hàng và doanh thu thực thu theo từng tuần (Thứ Hai – Chủ Nhật) trong kỳ đã chọn." />
        </div>
        <Text as="p" className="admin-result-count" role="status">
          {totalWeeks} tuần · {displayDate(summary.from)} – {displayDate(summary.to)}
        </Text>
      </header>

      {!hasReportActivity(summary) ? (
        <Text as="p" className="admin-empty" role="status">Chưa có dữ liệu trong kỳ này.</Text>
      ) : (
        <>
          <div className="report-table-scroll">
            <table className="admin-table report-table" role="table" aria-labelledby="report-weeks-heading">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Tuần</th>
                  <th role="columnheader" scope="col">Khoảng thời gian</th>
                  <th role="columnheader" scope="col" className="report-col-num">Lịch đặt</th>
                  <th role="columnheader" scope="col" className="report-col-num">Hoàn tất</th>
                  <th role="columnheader" scope="col" className="report-col-num">Đã hủy</th>
                  <th role="columnheader" scope="col" className="report-col-num">Đơn hàng</th>
                  <th role="columnheader" scope="col" className="report-col-num">Doanh thu dịch vụ</th>
                  <th role="columnheader" scope="col" className="report-col-num">Doanh thu gói liệu trình</th>
                  <th role="columnheader" scope="col" className="report-col-num">Tổng doanh thu</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visibleWeeks.map(week => (
                  <tr key={week.index} role="row">
                    <td role="cell" data-label="Tuần"><strong>Tuần {week.index}</strong></td>
                    <td role="cell" data-label="Khoảng thời gian" className="report-col-range">
                      {displayDate(week.from)} – {displayDate(week.to)}
                    </td>
                    <td role="cell" data-label="Lịch đặt" className="report-col-num">{week.appointments.total}</td>
                    <td role="cell" data-label="Hoàn tất" className="report-col-num">{week.appointments.completed}</td>
                    <td role="cell" data-label="Đã hủy" className="report-col-num">{week.appointments.cancelled}</td>
                    <td role="cell" data-label="Đơn hàng" className="report-col-num">
                      <span>{week.orders.total}</span>
                      {week.orders.total > 0 && <small className="report-cell-sub"> ({week.orders.paid} TT)</small>}
                    </td>
                    <td role="cell" data-label="Doanh thu dịch vụ" className="report-col-num">
                      {formatFullRevenue(week.revenue.service)}
                    </td>
                    <td role="cell" data-label="Doanh thu gói liệu trình" className="report-col-num">
                      {formatFullRevenue(week.revenue.package)}
                    </td>
                    <td role="cell" data-label="Tổng doanh thu" className="report-col-num report-col-strong">
                      {formatFullRevenue(week.revenue.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot role="rowgroup">
                <tr role="row" className="report-total-row">
                  <td role="cell" data-label="Tổng kỳ"><strong>Tổng cộng</strong></td>
                  <td role="cell" data-label="Khoảng thời gian" className="report-col-range">
                    {displayDate(summary.from)} – {displayDate(summary.to)}
                  </td>
                  <td role="cell" data-label="Lịch đặt" className="report-col-num"><strong>{totals.appointments.total}</strong></td>
                  <td role="cell" data-label="Hoàn tất" className="report-col-num"><strong>{totals.appointments.completed}</strong></td>
                  <td role="cell" data-label="Đã hủy" className="report-col-num"><strong>{totals.appointments.cancelled}</strong></td>
                  <td role="cell" data-label="Đơn hàng" className="report-col-num">
                    <strong>{totals.orders.total}</strong>
                    <small className="report-cell-sub"> ({totals.orders.paid} TT)</small>
                  </td>
                  <td role="cell" data-label="Doanh thu dịch vụ" className="report-col-num">
                    <strong>{formatFullRevenue(totals.revenue.service)}</strong>
                  </td>
                  <td role="cell" data-label="Doanh thu gói liệu trình" className="report-col-num">
                    <strong>{formatFullRevenue(totals.revenue.package)}</strong>
                  </td>
                  <td role="cell" data-label="Tổng doanh thu" className="report-col-num report-col-strong report-total-highlight">
                    <strong>{formatFullRevenue(totals.revenue.total)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {totalPages > 1 && (
            <nav className="admin-account-pagination report-pagination" aria-label="Phân trang bảng tuần">
              <Button
                className="admin-secondary-button"
                label="Trang trước"
                isDisabled={currentPage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              />
              <Text as="p" className="admin-result-count" role="status">
                Trang {currentPage} / {totalPages}
              </Text>
              <Button
                className="admin-secondary-button"
                label="Trang sau"
                isDisabled={currentPage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              />
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export function TopServicesTable({ summary }: { summary: ReportSummary }) {
  const { topServices, totals } = summary;
  const ranked = topServices ? rankTopServices(topServices, totals.revenue.total) : null;

  return (
    <section className="admin-card report-weeks-card" aria-labelledby="report-top-services-heading">
      <header className="admin-card-header report-table-header">
        <div className="report-title-with-tip">
          <Heading level={2} id="report-top-services-heading" className="admin-card-title">
            Top dịch vụ &amp; gói có doanh thu cao nhất
          </Heading>
          <InfoHint text="Xếp hạng các dịch vụ và gói liệu trình đóng góp doanh thu thực thu cao nhất trong kỳ báo cáo." />
        </div>
        {ranked && ranked.length > 0 && (
          <Text as="p" className="admin-result-count">Sắp xếp theo doanh thu giảm dần</Text>
        )}
      </header>

      {ranked === null ? (
        <Text as="p" className="admin-empty" role="status">
          Máy chủ chưa cung cấp dữ liệu phân rã doanh thu theo từng dịch vụ cho kỳ này.
        </Text>
      ) : ranked.length === 0 ? (
        <Text as="p" className="admin-empty" role="status">
          Chưa phát sinh doanh thu dịch vụ trong kỳ này.
        </Text>
      ) : (
        <div className="report-table-scroll">
          <table className="admin-table report-table report-services-table" role="table" aria-labelledby="report-top-services-heading">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Tên dịch vụ</th>
                <th role="columnheader" scope="col" className="report-col-num">Số lượt sử dụng</th>
                <th role="columnheader" scope="col" className="report-col-num">Số đơn hàng</th>
                <th role="columnheader" scope="col" className="report-col-num">Doanh thu</th>
                <th role="columnheader" scope="col">Tỷ trọng doanh thu</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {ranked.map(item => (
                <tr key={item.name} role="row">
                  <td role="cell" data-label="Tên dịch vụ">
                    <div className="report-service-name">
                      <span className="report-rank-badge" aria-hidden="true">#{item.rank}</span>
                      <strong>{item.name}</strong>
                    </div>
                  </td>
                  <td role="cell" data-label="Số lượt sử dụng" className="report-col-num">{item.usageCount} lượt</td>
                  <td role="cell" data-label="Số đơn hàng" className="report-col-num">{item.orderCount} đơn</td>
                  <td role="cell" data-label="Doanh thu" className="report-col-num report-col-strong">
                    {formatFullRevenue(item.revenue)}
                  </td>
                  <td role="cell" data-label="Tỷ trọng doanh thu">
                    <div className="report-share-cell">
                      <span className="report-share-bar" aria-hidden="true">
                        <i style={{ width: `${item.sharePercent}%` }} />
                      </span>
                      <span className="report-share-text">{formatPercent(item.sharePercent)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
