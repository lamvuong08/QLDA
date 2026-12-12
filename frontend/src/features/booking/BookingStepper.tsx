import { Check } from 'lucide-react';

const steps = ['Chọn dịch vụ', 'Chọn ngày và giờ', 'Xác nhận lịch hẹn'];

export function BookingStepper({ currentStep }: { currentStep: 1 | 2 | 3 }) {
  return <nav aria-label="Tiến trình đặt lịch">
    <ol className="booking-stepper">
      {steps.map((label, index) => {
        const completed = index + 1 < currentStep;
        return <li key={label} className={completed ? 'is-complete' : index + 1 === currentStep ? 'is-current' : ''} aria-current={index + 1 === currentStep ? 'step' : undefined}>
          <b className="booking-step-marker" aria-hidden="true">{completed ? <Check size={18} /> : index + 1}</b>
          <span>{label}{completed && <span className="booking-sr-only"> · Đã hoàn thành</span>}</span>
        </li>;
      })}
    </ol>
  </nav>;
}
