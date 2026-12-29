import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Asset } from './sections';
import { HomeStory } from './home-story';
import { HomeMap } from './home-map';
import { ContactForm } from './contact-form';
import { Header, Projects, News, menuItems } from './home-interactions';
import { Nature } from './home-nature';
import { CollectionCarousel } from './home-collection';
import { HomeLoading } from './home-loading';
import { firstPaintAssets, heroPreview } from './home-first-paint';
import { UnavailableNotice } from './unavailable-notice';
import { useHomeSectionScroll } from './home-section-scroll';
import './home.css';

export default function Home({ heroRevealed = false }: { heroRevealed?: boolean }) {
  const home = useRef<HTMLElement>(null);
  const footerContactTitle = useRef<HTMLHeadingElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  useHomeSectionScroll(home);
  const [showInvestor, setShowInvestor] = useState(false);
  const [homeReturn, setHomeReturn] = useState(0);
  const [noticeRequest, setNoticeRequest] = useState(0);

  useEffect(() => {
    const page = home.current;
    const title = footerContactTitle.current;
    const controls = floating.current;
    if (!page || !title || !controls) return;

    const rail = page.querySelector('.home-rail');
    const film = page.querySelector('#film');
    const layer = page.querySelector('#Values');
    const map = page.querySelector('#location');
    const operator = page.querySelector('#operator');
    const news = page.querySelector('#news');
    const mobileContent = Array.from(page.querySelectorAll(
      '.home-intro-copy, #film, #values, #story, #story-description, #Values, #location, ' +
      '.home-collection-heading, #projects, #operator, #news, .home-register-panel, ' +
      '.home-footer .home-socials, .home-footer-contact, .home-footer-back-top',
    ));
    const compactStory = window.matchMedia('(max-width: 760px)');
    const compactOperator = window.matchMedia('(max-width: 950px)');
    let frame = 0;
    let offset = 0;
    const update = () => {
      frame = 0;
      const middle = window.innerHeight / 2;
      const fixedTop = controls.getBoundingClientRect().top - offset;
      const fixedBottom = fixedTop + controls.offsetHeight;
      const overlapsContent = compactStory.matches && mobileContent.some((section) => {
        const rect = section.getBoundingClientRect();
        return rect.top < fixedBottom && rect.bottom > fixedTop;
      });
      const video = film?.getBoundingClientRect();
      const bulletin = news?.getBoundingClientRect();
      const partnerPanel = compactOperator.matches
        ? operator?.getBoundingClientRect()
        : undefined;
      const filmVisible = rail?.classList.contains('home-rail-pinned')
        ? rail.hasAttribute('data-film-visible')
        : video && video.top <= middle && video.bottom > middle;
      const hide = Boolean(
        filmVisible ||
        (bulletin && bulletin.top <= middle && bulletin.bottom > middle) ||
        overlapsContent ||
        (partnerPanel &&
          partnerPanel.top <= middle &&
          partnerPanel.bottom > middle) ||
        (layer &&
          map &&
          layer.getBoundingClientRect().top <= middle &&
          map.getBoundingClientRect().bottom > middle),
      );
      controls.inert = hide;
      controls.toggleAttribute('data-retracted', hide);
      const nextOffset = Math.min(
        0,
        title.getBoundingClientRect().top - fixedTop,
      );
      if (nextOffset === offset) return;
      offset = nextOffset;
      controls.style.setProperty('--floating-footer-offset', `${offset}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(page);
    const filmObserver = new MutationObserver(schedule);
    if (rail) {
      filmObserver.observe(rail, { attributeFilter: ['data-film-visible'] });
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
    return () => {
      observer.disconnect();
      filmObserver.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const switchOperator = () => setShowInvestor((current) => !current);

  function returnToHome(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (window.location.hash) {
      const { pathname, search } = window.location;
      window.history.pushState(null, '', pathname + search);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    setHomeReturn((current) => current + 1);
  }

  function backToTop() {
    const { hash, pathname, search } = window.location;
    if (hash) {
      window.history.replaceState(window.history.state, '', pathname + search);
    }
    home.current
      ?.querySelector<HTMLElement>('#home-title')
      ?.focus({ preventScroll: true });
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }

  return (
    <main
      ref={home}
      className="sala-home"
      id="home"
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button[data-unavailable]')
        ) {
          setNoticeRequest((current) => current + 1);
        }
      }}
    >
      <UnavailableNotice request={noticeRequest} />
      <HomeLoading
        key={homeReturn}
        returningHome={homeReturn > 0}
        heroRevealed={heroRevealed && homeReturn === 0}
      />
      <Header onReturnHome={returnToHome} />
      <HomeStory
        hero={
          <section
            className="home-hero"
            aria-labelledby="home-title"
            data-node-id="31429:19750"
          >
            <img src={heroPreview} className="home-cover" alt="" />
            <img
              src="/assets/dev/home-hero.webp"
              className="home-cover home-hero-full"
              alt=""
              fetchPriority="low"
              decoding="async"
              onLoad={(event) => {
                event.currentTarget.dataset.loaded = '';
              }}
              onError={(event) => {
                const image = event.currentTarget;
                if (!image.dataset.retried) {
                  image.dataset.retried = 'true';
                  image.src = '/assets/dev/home-hero.webp?retry=1';
                }
              }}
            />
            <div className="home-hero-title">
              <h1 id="home-title" tabIndex={-1}>
                KHU ĐÔ THỊ SALA
              </h1>
              <p>BẢN GIAO HƯỞNG TINH HOA</p>
              <button
                type="button"
                aria-label="Khám phá câu chuyện Sala"
                data-unavailable
              >
                <Asset name="dev/img3.svg" eager />
              </button>
            </div>
          </section>
        }
        openingMap={
          <div className="home-intro-map">
            <div className="home-intro-map-art">
              <Asset
                name="dev/about-map-preview.webp"
                alt="Bản đồ khu vực Sala"
                eager
              />
              <img
                src="/assets/dev/about-map-2600.webp"
                className="home-intro-map-full"
                alt=""
                onLoad={(event) => {
                  event.currentTarget.dataset.loaded = '';
                }}
                loading="lazy"
                decoding="async"
                fetchPriority="low"
              />
            </div>
            <picture className="home-intro-outline">
              <source
                media="(max-width: 760px)"
                srcSet={firstPaintAssets['dev/about-map-mobile-outline.svg']}
              />
              <Asset name="dev/imgVector2238.svg" eager />
            </picture>
            <span className="home-map-marker" data-node-id="28949:32075">
              <span className="home-map-marker-art">
                <Asset
                  name="dev/about-map-flower.webp"
                  className="home-marker-flower"
                  eager
                />
                <Asset
                  name="dev/about-map-pin-tip.svg"
                  className="home-marker-tip"
                  eager
                />
              </span>
            </span>
          </div>
        }
        intro={
          <section
            id="vision"
            className="home-intro"
            data-node-id="31429:22061"
          >
            <div className="home-intro-copy">
              <div className="home-intro-text">
                <p>
                  Sala là hệ sinh thái sống tinh hoa tại trung tâm Thủ Thiêm,
                  nơi không gian, dịch vụ và con người được phát triển đồng bộ,
                  vận hành liền mạch và cùng hòa nhịp để tạo nên một trải nghiệm
                  sống có chiều sâu và{' '}
                  <span className="home-intro-mobile-line">bản sắc riêng.</span>
                </p>
                <p>
                  Từ những lớp giá trị riêng biệt,
                  <br />
                  Sala hòa quyện thành một tổng thể sống trọn vẹn.
                </p>
              </div>
            </div>
          </section>
        }
      />

      <Nature />
      <HomeMap />

      <section
        id="collection"
        className="home-section home-collection"
        data-node-id="36065:36099"
      >
        <div className="home-collection-heading">
          <h2>
            Những sắc thái
            <br />
            của một chuẩn sống tinh hoa
          </h2>
          <p>
            Từ những không gian sống được chọn lọc đến những dấu ấn kiến trúc
            riêng biệt, mỗi bộ sưu tập tại Sala mang một sắc thái riêng, cùng
            góp phần tạo nên bản giao hưởng tinh hoa của toàn khu đô thị.
          </p>
        </div>
        <button
          type="button"
          className="home-cta home-sala-button"
          data-unavailable
        >
          <Asset name="dev/img5.svg" />
          Trải nghiệm không gian sống Sala
          <Asset name="dev/img5.svg" />
        </button>
        <CollectionCarousel />
      </section>

      <Projects />

      <section
        id="operator"
        className="home-section home-operator"
        data-node-id="31433:19333"
      >
        <div
          className="home-operator-panel"
          data-investor={showInvestor || undefined}
        >
          <div className="home-operator-backdrop">
            <Asset name="dev/imgDnVVnHanh.png" className="home-cover" />
          </div>
          <div className="home-operator-backdrop" data-investor-layer>
            <Asset name="dev/operator-investor-bg.png" className="home-cover" />
          </div>
          <div className="home-operator-logo">
            <Asset
              name="dev/imgLogoThiso1.png"
              alt={showInvestor ? '' : 'THISO'}
              eager
            />
            <Asset
              name="dev/operator-investor-logo.png"
              className="home-investor-logo"
              alt={showInvestor ? 'Đại Quang Minh' : ''}
              eager
            />
          </div>
          <div className="home-operator-copy">
            <div className="home-operator-description" aria-live="polite">
              <div data-investor-layer aria-hidden={!showInvestor}>
                <h2>Chủ đầu tư</h2>
                <p>
                  ĐẠI QUANG MINH (ĐQM), thành viên Tập đoàn THACO, đảm nhiệm vai
                  trò chủ lực trong hoạt động đầu tư – xây dựng các dự án hạ
                  tầng đô thị, khu đô thị tích hợp và bất động sản thương mại –
                  dịch vụ. Với triết lý “Tận tâm vì giá trị thật”, ĐQM kiến tạo
                  các công trình mang lại giá trị bền vững cho cộng đồng, đối
                  tác và nền kinh tế.
                </p>
                <p>
                  Tập trung vào các mô hình đô thị quy mô lớn, ĐQM phát triển
                  những khu đô thị hiện đại với hạ tầng đồng bộ, tiện ích đa
                  dạng và không gian sống hài hòa với thiên nhiên, đồng thời xây
                  dựng hệ sinh thái thương mại – dịch vụ gồm trung tâm thương
                  mại, văn phòng, khách sạn và các tổ hợp đa chức năng tại các
                  vị trí chiến lược.
                </p>
                <p>
                  Các dự án tiêu biểu như Khu đô thị Sala tại Thủ Thiêm thể hiện
                  rõ định hướng phát triển khu đô thị cao cấp – sinh thái – biểu
                  tượng, nơi hạ tầng, tiện ích và trải nghiệm sống được tích hợp
                  liền mạch.
                </p>
                <p>
                  Song song đó, ĐQM đầu tư vào hạ tầng giao thông và khu công
                  nghiệp chuyên ngành, góp phần thúc đẩy kết nối vùng và tăng
                  trưởng kinh tế bền vững. Với cách tiếp cận toàn diện và tầm
                  nhìn dài hạn, ĐQM khẳng định vai trò là nhà phát triển đô thị
                  uy tín, kiến tạo những giá trị bền vững được bồi đắp theo thời
                  gian.
                </p>
              </div>
              <div aria-hidden={showInvestor}>
                <h2>Đơn vị vận hành</h2>
                <p>
                  THISO, thành viên Tập đoàn THACO, hoạt động trong lĩnh vực
                  quản lý vận hành bất động sản đô thị và hệ sinh thái thương
                  mại – dịch vụ. Với định hướng “Một điểm đến – Nhiều tiện ích,
                  dịch vụ” và lấy trải nghiệm khách hàng làm trung tâm, THISO
                  kiến tạo các điểm đến quy mô lớn: Trung tâm thương mại Thiso
                  Mall, đại siêu thị số một Hàn Quốc Emart, văn phòng Thisofic,
                  trung tâm hội nghị – tiệc cưới thế hệ mới Thiskyhall, cùng các
                  mô hình F&B trải nghiệm khác biệt như nhà hàng Red Junk
                  Hongkong Fusion và chuỗi Café Beso – café theo chủ đề Mascot
                  tiên phong tại Việt Nam.
                </p>
                <p>
                  Tại Sala, THISO đóng vai trò đơn vị quản lý vận hành, đảm bảo
                  sự kết nối liền mạch giữa không gian sống và các hệ sinh thái
                  tiện ích Sala, góp phần nâng tầm chuẩn sống và kiến tạo trải
                  nghiệm toàn diện cho cộng đồng cư dân và du khách.
                </p>
              </div>
            </div>
            <div className="home-operator-controls">
              <button
                type="button"
                aria-label="Đơn vị trước"
                onClick={switchOperator}
              >
                <Asset name="dev/img2.svg" />
              </button>
              <button
                type="button"
                aria-label="Đơn vị tiếp theo"
                onClick={switchOperator}
              >
                <Asset name="dev/img2.svg" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <News />

      <section
        id="contact"
        className="home-register"
        data-node-id="31429:21699"
      >
        <Asset
          name="dev/register-background-960.webp"
          srcSet="/assets/dev/register-background-960.webp 960w, /assets/dev/register-background-2160.webp 2160w"
          sizes="100vw"
          className="home-cover"
        />
        <div className="home-register-panel" data-node-id="31429:21698">
          <div className="home-register-copy">
            <div>
              <h2>
                Đăng ký
                <br />
                nhận thông tin
              </h2>
              <p>
                Đăng ký ngay để nhận thông tin chính thức
                <br />
                và chính sách ưu đãi mới nhất
              </p>
            </div>
          </div>
          <ContactForm onSubmit={() => setNoticeRequest((current) => current + 1)} />
        </div>
      </section>

      <footer
        className="home-footer"
        id="footer-navigation"
        data-node-id="31429:16904"
      >
        <div className="home-footer-grid">
          <div className="home-footer-brand">
            <a
              className="home-footer-logo"
              href="/"
              aria-label="SALA – Trang chủ"
              onClick={returnToHome}
            >
              <Asset name="dev/imgSalaId4C1.png" className="home-logo" />
            </a>
            <div className="home-socials">
              <button type="button" data-unavailable>
                <Asset name="dev/footer-facebook.svg" alt="Facebook" />
              </button>
              <button type="button" data-unavailable>
                <Asset name="dev/imgIcon1.svg" alt="YouTube" />
              </button>
              <button type="button" data-unavailable>
                <Asset name="dev/imgIcon2.svg" alt="TikTok" />
              </button>
            </div>
          </div>
          <nav aria-label="Khám phá">
            <h3>Khám phá</h3>
            <ul>
              {menuItems
                .filter((item) => !item.hideInFooter)
                .map(
                  ({
                    label,
                    href,
                    external,
                    footerLabel,
                    mobileFooterLabel,
                  }) => (
                    <li key={label}>
                      {href ? (
                        <a
                          href={href}
                          target={external ? '_blank' : undefined}
                          rel={external ? 'noopener' : undefined}
                          onClick={external ? undefined : returnToHome}
                        >
                          {mobileFooterLabel ? (
                            <>
                              <span className="home-footer-desktop-label">
                                {footerLabel ?? label}
                              </span>
                              <span className="home-footer-mobile-label">
                                {mobileFooterLabel}
                              </span>
                            </>
                          ) : (
                            (footerLabel ?? label)
                          )}
                        </a>
                      ) : (
                        <button type="button" data-unavailable>
                          {footerLabel ?? label}
                        </button>
                      )}
                    </li>
                  ),
                )}
            </ul>
          </nav>
          <div className="home-footer-contact">
            <h3 ref={footerContactTitle}>Liên hệ</h3>
            <address>
              <p>
                <Asset name="dev/imgElements3.svg" />
                <span>
                  <strong>Địa chỉ</strong>
                  Sala Sales Gallery - Tầng 2, 12 Mai Chí Thọ,{' '}
                  <br className="home-footer-address-break" />
                  An Khánh, TP. HCM
                </span>
              </p>
              <p>
                <Asset name="dev/imgCall.svg" />
                <span>
                  <strong>Hotline</strong>
                  (+84) 91 152 15 15
                </span>
              </p>
              <p>
                <Asset name="dev/footer-email.svg" />
                <span>
                  <strong>Email</strong>
                  Thiso.kinhdoanhbds@thiso.vn
                </span>
              </p>
            </address>
          </div>
        </div>
        <div className="home-footer-legal">
          <button type="button" data-unavailable>
            Chính sách bảo mật
          </button>
          <button type="button" data-unavailable>
            Điều khoản sử dụng
          </button>
          <button type="button" data-unavailable>
            Câu hỏi thường gặp
          </button>
          <button
            className="home-footer-back-top"
            type="button"
            aria-label="Về đầu trang"
            onClick={backToTop}
          >
            <Asset name="dev/floating-caret.svg" eager />
          </button>
        </div>
        <div className="home-footer-bottom">
          <span>©2026 SALA Bảo lưu mọi quyền</span>
          <span>SALA</span>
        </div>
      </footer>
      <div
        ref={floating}
        className="home-floating"
        role="group"
        aria-label="Liên hệ và điều hướng nhanh"
      >
        <div className="home-floating-action">
          <a href="tel:+84911521515" aria-label="Gọi điện">
            <Asset name="dev/floating-call.svg" eager />
            <span aria-hidden="true">Gọi điện</span>
          </a>
        </div>
        <div className="home-floating-action">
          <button type="button" aria-label="Nhắn tin" data-unavailable>
            <Asset name="dev/floating-chat.svg" eager />
            <span aria-hidden="true">Nhắn tin</span>
          </button>
        </div>
        <div className="home-floating-action home-floating-register">
          <a href="#contact" aria-label="Đăng ký">
            <Asset name="dev/floating-register.svg" eager />
            <span aria-hidden="true">Đăng ký</span>
          </a>
        </div>
      </div>
    </main>
  );
}
