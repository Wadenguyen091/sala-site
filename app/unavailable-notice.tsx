import { useEffect, useRef } from 'react';
import { SalaPrimaryButton } from './sala-primary-button';
import { Asset } from './sections';
import './unavailable-notice.css';

export function UnavailableNotice({ request }: { request: number }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const notice = dialog.current;
    if (!request || !notice) return;
    if (!notice.open) notice.showModal();
    const timeout = window.setTimeout(() => {
      if (notice.open) notice.close();
    }, 2400);
    return () => window.clearTimeout(timeout);
  }, [request]);

  return (
    <dialog
      ref={dialog}
      className="unavailable-notice"
      aria-labelledby="unavailable-notice-title"
      aria-describedby="unavailable-notice-description"
      data-node-id="34244:31206"
    >
      <header>
        <span>Thông báo</span>
        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={() => dialog.current?.close()}
        >
          <Asset name="dev/unavailable-notice-close.svg" />
        </button>
      </header>
      <div className="unavailable-notice-illustration">
        <span>
          <Asset name="dev/unavailable-notice-flower.png" />
        </span>
      </div>
      <div className="unavailable-notice-copy">
        <h2 id="unavailable-notice-title">Trang đang được cập nhật</h2>
        <p id="unavailable-notice-description">
          Nội dung đang được hoàn thiện.
          <br />
          Anh/chị có thể tiếp tục khám phá Sala.
        </p>
      </div>
      <SalaPrimaryButton onClick={() => dialog.current?.close()}>
        Đã hiểu
      </SalaPrimaryButton>
    </dialog>
  );
}
