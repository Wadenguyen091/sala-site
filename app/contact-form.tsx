'use client';

import { useId, useState } from 'react';
import type { ChangeEvent, FocusEvent, SyntheticEvent } from 'react';
import { Select } from '@base-ui/react/select';
import { Asset } from './sections';
import { Checkbox } from '@/components/ui/checkbox';
import { SalaPrimaryButton } from './sala-primary-button';

const consultationOptions = [
  'Thông tin dự án',
  'Tư vấn sản phẩm',
  'Đăng ký tham quan dự án',
  'Chính sách bán hàng',
  'Nhà mẫu',
  'Ưu đãi',
  'Khác',
];

const fields = {
  name: {
    label: 'Họ và tên',
    required: true,
    error: 'Lỗi cú pháp tên',
  },
  phone: {
    label: 'Số điện thoại',
    required: true,
    error: 'Vui lòng nhập lại số điện thoại',
  },
  email: {
    label: 'Email',
    required: false,
    error: 'Vui lòng nhập địa chỉ email hợp lệ.',
  },
  message: {
    label: 'Nội dung cần tư vấn',
    required: true,
    error: 'Vui lòng nhập nội dung cần tư vấn',
  },
};

function RegistrationField({ name }: { name: keyof typeof fields }) {
  const { label, required, error } = fields[name];
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  const isPhone = name === 'phone';

  function validate(
    control: HTMLInputElement | HTMLTextAreaElement,
    showError = true,
  ) {
    const value = control.value.trim();
    const valid =
      name === 'email'
        ? control.validity.valid
        : isPhone
          ? /^0?\d{9}$/.test(value.replace(/[\s.()-]/g, ''))
          : name === 'name'
            ? /\p{L}/u.test(value)
            : value.length > 0;
    if (name !== 'email') control.setCustomValidity(valid ? '' : error);
    if (showError) setInvalid(!valid);
  }

  const controlProps = {
    id,
    name,
    required,
    'aria-invalid': invalid || undefined,
    'aria-describedby': invalid ? `${id}-error` : undefined,
    onInvalid: (event: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      event.preventDefault();
      validate(event.currentTarget);
    },
    onBlur: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      validate(event.currentTarget),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (isPhone) {
        const value = event.currentTarget.value;
        const nationalNumber = value.replace(/^\s*(?:\(\+84\)|\+84)\s*/, '');
        if (nationalNumber !== value)
          event.currentTarget.value = nationalNumber;
      }
      validate(event.currentTarget, invalid);
    },
  };

  return (
    <div className="home-register-field" data-invalid={invalid || undefined}>
      <label htmlFor={id}>
        {label}
        {required && (
          <>
            {' '}
            <span className="home-register-required">*</span>
          </>
        )}
      </label>
      <div className="home-register-field-line">
        {isPhone && <span aria-hidden="true">(+84)</span>}
        {name === 'message' ? (
          <textarea {...controlProps} rows={2} />
        ) : (
          <input
            {...controlProps}
            type={isPhone ? 'tel' : name === 'email' ? 'email' : 'text'}
            autoComplete={name === 'name' ? 'off' : isPhone ? 'tel-national' : name}
          />
        )}
      </div>
      {invalid && (
        <p className="home-register-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ContactForm({ onSubmit }: { onSubmit?: () => void }) {
  const optIn = useId();
  const consent = useId();
  const category = useId();
  return (
    <form
      className="home-register-form"
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <div className="home-register-fields">
        <RegistrationField name="name" />
        <div className="home-register-details">
          <RegistrationField name="phone" />
          <RegistrationField name="email" />
        </div>
        <div className="home-register-field">
          <label id={category}>
            Danh mục tư vấn <span className="home-register-required">*</span>
          </label>
          <Select.Root
            name="category"
            defaultValue={consultationOptions[0]}
            required
            modal={false}
          >
            <Select.Trigger
              aria-labelledby={category}
              className="home-register-select"
            >
              <Select.Value />
              <Select.Icon>
                <Asset name="dev/register-select-chevron.svg" />
              </Select.Icon>
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner
                className="home-register-select-positioner"
                alignItemWithTrigger={false}
                align="start"
                sideOffset={4}
              >
                <Select.Popup className="home-register-select-popup">
                  <Select.List>
                    {consultationOptions.map((option) => (
                      <Select.Item key={option} value={option}>
                        <Select.ItemText>{option}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.List>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </div>
        <RegistrationField name="message" />
      </div>
      <div className="home-register-consent">
        <label className="home-opt-in" htmlFor={optIn}>
          <Checkbox id={optIn} name="marketing" />
          <span>
            Tôi đồng ý nhận thông tin về các dự án bất động sản, chương trình ưu
            đãi và các tin tức khác qua Email/
            <wbr />
            SMS/
            <wbr />
            Zalo từ THACO và các TĐTV.
          </span>
        </label>
        <div className="home-opt-in">
          <Checkbox
            id={consent}
            name="consent"
            required
            aria-labelledby={consent + '-text'}
          />
          <span id={consent + '-text'}>
            <label htmlFor={consent}>
              Bằng cách nhấn nút Gửi yêu cầu, tôi đồng ý cho phép THACO và các
              TĐTV xử lý thông tin để liên hệ hỗ trợ theo{' '}
            </label>
            <button type="button" data-unavailable>
              Chính sách bảo mật
            </button>
            .{' '}
            <span className="home-register-required">*</span>
          </span>
        </div>
      </div>
      <SalaPrimaryButton className="home-register-primary" type="submit">
        Gửi yêu cầu
      </SalaPrimaryButton>
    </form>
  );
}
