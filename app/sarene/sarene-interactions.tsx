'use client';

import { useRef, useState } from 'react';
import type { FormEvent, PointerEvent } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { HeaderLanguage, type HeaderLanguageValue } from '../header-language';

const assets = '/assets/sarene-direction';
const sections = [
  ['tong-quan', 'Tổng quan'], ['vi-tri', 'Vị trí'], ['kien-truc', 'Kiến trúc'],
  ['mat-bang', 'Mặt bằng'], ['dang-ky', 'Đăng ký'],
] as const;

export function SareneLanguage() {
  const [language, setLanguage] = useState<HeaderLanguageValue>('VN');
  return <HeaderLanguage value={language} onChange={setLanguage} />;
}

export function SareneMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  return <details ref={menu} className="sarene-menu" onKeyDown={event => {
    if (event.key === 'Escape' && menu.current) {
      menu.current.open = false;
      menu.current.querySelector('summary')?.focus();
    }
  }}>
    <summary aria-label="Menu"><span /><span /><span /></summary>
    <nav aria-label="Điều hướng Sarene">
      {[...sections, ['tin-tuc', 'Tin tức'], ['cau-hoi', 'Câu hỏi thường gặp']].map(([id, label]) =>
        <a key={id} href={`#${id}`} onClick={() => { if (menu.current) menu.current.open = false; }}>{label}</a>)}
    </nav>
  </details>;
}

export function SareneSectionNav() {
  return <nav className="sarene-section-nav" aria-label="Mục lục landing Sarene" data-node-id="33005:19165">
    {sections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
  </nav>;
}

const architectureSlides = [
  ['architecture.png', 'Không gian cảnh quan và phố thương mại Sarene'],
  ['hero.png', 'Phối cảnh tổng thể các tháp Sarene'],
] as const;

export function SareneArchitecture() {
  const [active, setActive] = useState(0);
  const [image, description] = architectureSlides[active];
  function move(direction: number) {
    setActive(value => (value + direction + architectureSlides.length) % architectureSlides.length);
  }

  return <section className="sarene-architecture" id="kien-truc" aria-labelledby="sarene-architecture-title" data-node-id="33150:56931">
    <div className="sarene-architecture-backdrop"><img src={`${assets}/${image}`} alt={description} loading="lazy" /></div>
    <div className="sarene-architecture-frame">
      <div className="sarene-architecture-thumbs" role="group" aria-label="Chọn phối cảnh">
        {architectureSlides.map(([src, alt], index) =>
          <button key={src} type="button" aria-label={alt} aria-pressed={index === active} onClick={() => setActive(index)}>
            <img src={`${assets}/${src}`} alt="" loading="lazy" />
          </button>)}
      </div>
      <button type="button" className="sarene-architecture-discover" onClick={() => move(1)} aria-label="Khám phá Sarene, xem phối cảnh tiếp theo">KHÁM PHÁ<br />SARENE</button>
      <div className="sarene-architecture-caption">
        <div><h2 id="sarene-architecture-title">Thiết kế &amp; kiến trúc</h2><p>Sảnh riêng, kính Low-E và trần cao giúp căn hộ thoáng sáng.</p></div>
        <div className="sarene-architecture-arrows" role="group" aria-label="Điều hướng bộ ảnh">
          {([[-1, 'Ảnh trước', 'prev'], [1, 'Ảnh tiếp theo', 'next']] as const).map(([direction, label, icon]) =>
            <button key={icon} type="button" aria-label={label} onClick={() => move(direction)}>
              <img src={`${assets}/architecture-${icon}.svg`} alt="" />
            </button>)}
        </div>
      </div>
      <div className="sarene-architecture-progress" aria-hidden="true"><i style={{ width: `${(active + 1) / architectureSlides.length * 100}%` }} /></div>
      <span className="sr-only" role="status">Ảnh {active + 1} / {architectureSlides.length}: {description}</span>
    </div>
  </section>;
}

const mapTabs = ['Tổng quan', 'Khu đô thị', 'Tiện ích'];
const pins = [
  [1343.84, 292.12, 'webiconamenity'], [1372.96, 330.2, 'webiconamenity1'],
  [1414.4, 358.2, 'webiconamenity2'], [1439.04, 389.56, 'webiconamenity2'],
  [1476, 459, 'webiconamenity1'], [1551.04, 546.36, 'webiconamenity3'],
  [1510.72, 726.68, 'webiconamenity4'], [1470.4, 611.32, 'webiconamenity5'],
  [1417.76, 543, 'webiconamenity6'], [1388.64, 498.2, 'webiconamenity6'],
  [1351.68, 432.12, 'webiconamenity2'], [1329.28, 405.24, 'webiconamenity2'],
  [1294.56, 363.8, 'webiconamenity6'], [1246.4, 308.92, 'elements'],
  [1262.08, 508.28, 'webiconamenity7'], [1196, 498.2, 'webiconamenity8'],
  [1206.08, 247.32, 'webiconamenity9'], [1145.6, 277.56, 'webiconamenity10'],
  [1079.52, 285.4, 'webiconamenity8'], [1189.28, 358.2, 'webiconamenity11'],
  [1089.6, 320.12, 'webiconamenity10'], [1283.36, 312.28, 'webiconamenity12'],
  [1397.6, 429.88, 'webiconamenity12'],
] as const;

export function SareneMap() {
  const [view, setView] = useState(2);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<number>();
  const map = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);

  function reset() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelected(undefined);
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag.current = { x: event.clientX - pan.x, y: event.clientY - pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePan(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setPan({
      x: Math.max(-430, Math.min(430, event.clientX - drag.current.x)),
      y: Math.max(-350, Math.min(350, event.clientY - drag.current.y)),
    });
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await map.current?.requestFullscreen?.().catch(() => {});
  }

  return (
    <section className="sarene-section sarene-location" id="vi-tri" aria-labelledby="sarene-map-title" data-node-id="33150:56559">
      <div className="sarene-wrap">
        <h2 id="sarene-map-title">Vị trí &amp; tiện ích</h2>
        <div className="sarene-map" data-view={view} ref={map}>
          <div className="sarene-map-interactive" onPointerDown={startPan} onPointerMove={movePan} onLostPointerCapture={() => { drag.current = undefined; }}>
            <div className="sarene-map-transform" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
              <div className="sarene-map-stage">
                <img className="sarene-map-art" src={`${assets}/map-phicnhnhnnproduction.png`} alt="Phối cảnh bản đồ khu đô thị Sala" loading="lazy" draggable={false} />
                <div className="sarene-map-haze" aria-hidden="true">
                  <img src={`${assets}/map-f6fdc84c224042fda2f83e4bb0968f0d5.png`} alt="" loading="lazy" />
                </div>
                {view === 2 ? pins.map(([left, top, icon], index) => (
                  <button key={`${left}-${top}`} type="button" className="sarene-map-pin" style={{ left, top }}
                    aria-label={`Điểm tiện ích ${index + 1}`} aria-pressed={selected === index}
                    onClick={() => setSelected(selected === index ? undefined : index)}>
                    <img src={`${assets}/map-${icon}.svg`} alt="" draggable={false} />
                  </button>
                )) : null}
              </div>
            </div>
          </div>
          <div className="sarene-map-tools" role="group" aria-label="Công cụ bản đồ">
            <button type="button" aria-label="Phóng to" disabled={zoom >= 1.8} onClick={() => setZoom(value => Math.min(1.8, value + 0.2))}><img src={`${assets}/map-vector.svg`} alt="" /></button>
            <button type="button" aria-label="Thu nhỏ" disabled={zoom <= 0.8} onClick={() => setZoom(value => Math.max(0.8, value - 0.2))}><img src={`${assets}/map-vector1.svg`} alt="" /></button>
            <button type="button" aria-label="Về vị trí ban đầu" onClick={reset}><img src={`${assets}/map-vector2.svg`} alt="" /></button>
            <button type="button" aria-label="Bật hoặc tắt bản đồ toàn màn hình" onClick={toggleFullscreen}><img src={`${assets}/map-vector3.svg`} alt="" /></button>
          </div>
          {selected !== undefined && <div className="sarene-map-selection" role="status">
            <strong>Điểm tiện ích {selected + 1}</strong>
            <button type="button" aria-label="Đóng thông tin điểm tiện ích" onClick={() => setSelected(undefined)}>×</button>
          </div>}
          <div className="sarene-map-tabs" role="group" aria-label="Chế độ bản đồ">
            {mapTabs.map((tab, index) => (
              <button type="button" key={tab} aria-pressed={view === index} onClick={() => { reset(); setView(index); }}>
                <img src={`${assets}/map-vector${index + 4}.svg`} alt="" />{tab}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function SareneRegister() {
  const [status, setStatus] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('Bản chạy thử chưa kết nối gửi yêu cầu tư vấn. Thông tin của anh/chị chưa được gửi.');
  }

  return (
    <section className="sarene-section sarene-register" id="dang-ky" aria-labelledby="sarene-register-title">
      <div className="sarene-register-card">
        <h2 id="sarene-register-title">Đăng ký tư vấn</h2>
        <form className="sarene-form" onSubmit={submit} onChange={() => setStatus('')}>
          <label>Họ và tên khách hàng *<input name="name" autoComplete="name" required /></label>
          <label>Số điện thoại *<input name="phone" type="tel" autoComplete="tel" placeholder="(+84)" required /></label>
          <label>Email (không bắt buộc)<input name="email" type="email" autoComplete="email" /></label>
          <label>Danh mục tư vấn *
            <select name="category" defaultValue="project" required>
              <option value="" disabled>Chọn danh mục</option>
              <option value="project">Thông tin dự án</option>
              <option value="visit">Tham quan dự án</option>
            </select>
          </label>
          <label className="sarene-message">Nội dung cần tư vấn<textarea name="message" rows={1} /></label>
          <label className="sarene-opt-in">
            <Checkbox name="opt-in" aria-label="Đồng ý nhận thông tin (không bắt buộc)" />
            <span>Tôi đồng ý nhận thông tin về các dự án bất động sản, chương trình ưu đãi và các tin tức khác qua Email/SMS/Zalo từ THACO và các TĐTV (không bắt buộc).</span>
          </label>
          <button type="submit" className="sarene-button">Gửi yêu cầu</button>
          {status ? <p role="status">{status}</p> : null}
        </form>
        <p className="sarene-privacy">Bằng cách nhấn nút Gửi yêu cầu, tôi đồng ý cho phép THACO và các TĐTV xử lý thông tin để liên hệ hỗ trợ theo <span>Chính sách bảo mật.</span></p>
      </div>
    </section>
  );
}
