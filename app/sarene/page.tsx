import type { Metadata } from 'next';
import { SareneArchitecture, SareneLanguage, SareneMap, SareneMenu, SareneRegister, SareneSectionNav } from './sarene-interactions';
import './sarene.css';

const assets = '/assets/sarene-direction';
const projectUrl = 'https://sarene-sala.vn/';
const news = [
  ['news-planning.png', 'Quy hoạch', '2026-10-16', '16 - 10 - 2026', 'Trung tâm hành chính mới định hình diện mạo Thủ Thiêm'],
  ['news-gallery.png', 'Sự kiện', '2026-10-08', '08 - 10 - 2026', 'Sala Sales Gallery mở ra hành trình trải nghiệm mới'],
  ['news-lifestyle.png', 'Nhịp sống', '2026-09-28', '28 - 09 - 2026', 'Nhịp sống xanh bên công viên và mặt nước Sala'],
] as const;

export const metadata: Metadata = {
  title: 'Sarene | Khu đô thị Sala',
  description: 'Sarene, tổ hợp căn hộ và phố thương mại tại Bắc Sala, Thủ Thiêm.',
};

export default function SarenePage() {
  return (
    <main className="sarene" id="sarene">
      <header className="sarene-header">
        <a href="#sarene" aria-label="Sarene, đầu trang">
          <img src={`${assets}/header-logo.png`} alt="Sarene" width="173" height="64" />
        </a>
        <div className="sarene-header-end">
          <SareneLanguage />
          <SareneMenu />
        </div>
      </header>

      <section className="sarene-hero" aria-labelledby="sarene-title" data-node-id="33150:56507">
        <div className="sarene-hero-image">
          <img src={`${assets}/hero.png`} alt="Phối cảnh các tháp Sarene nhìn từ Bắc Sala" fetchPriority="high" />
        </div>
        <div className="sarene-hero-copy">
          <div><h1 id="sarene-title">SARENE</h1><p>Kiến tạo trải nghiệm sống đa tầng</p></div>
          <a className="sarene-button" href="#dang-ky">Đăng ký tư vấn</a>
        </div>
      </section>

      <SareneSectionNav />

      <section className="sarene-section sarene-about" id="tong-quan" aria-labelledby="sarene-overview-title" data-node-id="33150:56550">
        <div className="sarene-wrap sarene-overview">
          <div>
            <p className="sarene-eyebrow">Bắc Sala · Thủ Thiêm</p>
            <h2 id="sarene-overview-title">Về Sarene</h2>
          </div>
          <p className="sarene-overview-copy">Tổ hợp căn hộ và phố thương mại tại Bắc Sala, kết nối hai Central Pavilion với tuyến phố Bến Du Thuyền Hoàng Thế Thiện.</p>
        </div>
      </section>
      <section className="sarene-stat-section" aria-label="Thông số nổi bật" data-node-id="33150:56493">
        <dl className="sarene-stats">
          <div><dt>Tháp</dt><dd>04</dd></div>
          <div><dt>Tầng</dt><dd>25</dd></div>
          <div><dt>Căn hộ ở</dt><dd>441</dd></div>
          <div><dt>Căn hộ thương mại</dt><dd>60</dd></div>
        </dl>
      </section>

      <SareneMap />
      <SareneArchitecture />

      <section className="sarene-section sarene-floorplan" id="mat-bang" aria-labelledby="sarene-floorplan-title">
        <div className="sarene-wrap sarene-floorplan-grid">
          <h2 id="sarene-floorplan-title">Sa bàn &amp; mặt bằng</h2>
          <div>
            <dl>
              <div><dt>Shop Apartment</dt><dd>Tầng 1–3</dd></div>
              <div><dt>Căn hộ 1–4 phòng ngủ</dt><dd>Tầng 5–25</dd></div>
            </dl>
            <a className="sarene-floorplan-link" href={projectUrl} target="_blank" rel="noreferrer">Xem mặt bằng trên website Sarene</a>
          </div>
        </div>
      </section>

      <SareneRegister />

      <section className="sarene-section sarene-news" id="tin-tuc" aria-labelledby="sarene-news-title" data-node-id="33005:19438">
        <div className="sarene-wrap">
          <div className="sarene-news-heading"><h2 id="sarene-news-title">Tin tức từ Sala</h2><a className="sarene-button" href="/#news">Xem tất cả</a></div>
          <div className="sarene-news-grid">
            {news.map(([image, category, date, label, title]) => <article key={image}>
              <img src={`${assets}/${image}`} alt="" loading="lazy" />
              <div><span>{category}</span><time dateTime={date}>{label}</time></div>
              <h3>{title}</h3>
            </article>)}
          </div>
        </div>
      </section>

      <section className="sarene-section sarene-faq" id="cau-hoi" aria-labelledby="sarene-faq-title">
        <div className="sarene-wrap sarene-faq-inner">
          <h2 id="sarene-faq-title"><span>Câu hỏi</span> thường gặp</h2>
          <details name="sarene-questions" open>
            <summary>Tôi có thể đăng ký tư vấn về Sarene ở đâu?</summary>
            <p>Dùng form Đăng ký tư vấn trên trang này để gửi thông tin cho đội ngũ tư vấn.</p>
          </details>
          <details name="sarene-questions">
            <summary>Làm sao để nhận lịch tham quan dự án?</summary>
            <p>Chọn Tham quan dự án trong mục Danh mục tư vấn.</p>
          </details>
          <details name="sarene-questions">
            <summary>Khi nào có thể xem mặt bằng tầng và căn hộ?</summary>
            <p>Xem thông tin hiện có tại <a href="https://sarene-sala.vn/" target="_blank" rel="noreferrer">website Sarene</a>.</p>
          </details>
        </div>
      </section>

      <footer className="sarene-footer" data-node-id="33005:19486">
        <div className="sarene-wrap">
          <a href="#sarene" aria-label="Sarene, về đầu trang"><img className="sarene-footer-logo" src={`${assets}/logo.png`} alt="Sarene" loading="lazy" /></a>
          <div className="sarene-footer-social" aria-label="Kênh thông tin dự án">
            {[
              ['facebook', 'Facebook', 'https://www.facebook.com/search/top?q=Khu%20%C4%91%C3%B4%20th%E1%BB%8B%20Sala'],
              ['youtube', 'YouTube', 'https://www.youtube.com/results?search_query=Khu+%C4%91%C3%B4+th%E1%BB%8B+Sala'],
              ['tiktok', 'TikTok', 'https://www.tiktok.com/search?q=Khu%20%C4%91%C3%B4%20th%E1%BB%8B%20Sala'],
            ].map(([icon, label, href]) => <a key={icon} href={href} aria-label={`Tìm Sala trên ${label}`}><img src={`${assets}/footer-${icon}.svg`} alt="" /></a>)}
          </div>
          <h2>Liên hệ</h2>
          <ul className="sarene-footer-contact">
            <li><img src={`${assets}/footer-location.svg`} alt="" /><address>Sala Sales Gallery - Tầng 2, 12 Mai Chí Thọ,<br />An Khánh, TP. HCM</address></li>
            <li><img src={`${assets}/footer-phone.svg`} alt="" /><a href="tel:+84911521515">(+84) 91 152 15 15</a></li>
            <li><img src={`${assets}/footer-email.svg`} alt="" /><a href="mailto:Thiso.kinhdoanhbds@thiso.vn">Thiso.kinhdoanhbds@thiso.vn</a></li>
          </ul>
          <nav className="sarene-footer-links" aria-label="Thông tin dự án">
            <a href={projectUrl}>Thông tin pháp lý dự án</a><a href={projectUrl}>Chính sách bảo mật</a><a href={projectUrl}>Điều khoản sử dụng</a><a href="#cau-hoi">Câu hỏi thường gặp</a>
          </nav>
        </div>
        <div className="sarene-footer-bottom"><span>©2026 SALA Bảo lưu mọi quyền</span><a href="/">SALA</a></div>
      </footer>
    </main>
  );
}
