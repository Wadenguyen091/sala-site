import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, MouseEventHandler, PointerEvent } from 'react';
import { Select } from '@base-ui/react/select';
import { projectPreviews } from './home-project-previews';
import { Asset } from './sections';
import { HeaderLanguage, type HeaderLanguageValue } from './header-language';

export const menuItems = [
  { label: 'Trang chủ', href: '/' },
  { label: 'Câu chuyện Sala', footerLabel: 'Câu chuyện SALA' },
  { label: 'Không gian sống' },
  { label: 'Hệ sinh thái' },
  { label: 'Nhật ký kiến tạo' },
  {
    label: 'Sa bàn 3D',
    href: 'https://sala-masterplan.vercel.app/masterplan.html#view=urban',
    external: true,
    mobileFooterLabel: 'Sa Bàn 3D',
  },
  { label: 'Liên hệ', hideInFooter: true },
];

const menuBackgrounds = [
  ['menu-home-desktop.jpg', 'menu-home-mobile.jpg'],
  ['menu-2-desktop.jpg', 'menu-2-mobile.jpg'],
  ['menu-3-desktop.jpg', 'menu-3-desktop.jpg'],
  ['menu-4-desktop.jpg', 'menu-4-desktop.jpg'],
  ['menu-5-desktop.jpg', 'menu-5-mobile.jpg'],
  ['menu-6-desktop.jpg', 'menu-6-mobile.jpg'],
  ['menu-7-desktop.jpg', 'menu-7-mobile.jpg'],
];

const menuSocials = [
  ['Facebook', 'dev/menu-facebook.svg'],
  ['YouTube', 'dev/menu-youtube.svg'],
  ['TikTok', 'dev/menu-tiktok.svg'],
];

export function Header({
  onReturnHome,
}: {
  onReturnHome: MouseEventHandler<HTMLAnchorElement>;
}) {
  const header = useRef<HTMLElement>(null);
  const readingProgress = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [touchHeaderOpen, setTouchHeaderOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [backgroundIndex, setBackgroundIndex] = useState(0);
  const backgrounds = useRef<(HTMLImageElement | null)[]>([]);
  const [language, setLanguage] = useState<HeaderLanguageValue>('VN');

  useEffect(() => {
    const element = header.current;
    const fill = readingProgress.current;
    if (!element || !fill) return;
    const mobile = window.matchMedia('(max-width: 760px)');
    let frame = 0;

    const update = () => {
      frame = 0;
      const { scrollY, innerHeight } = window;
      element.toggleAttribute('data-scrolled', scrollY > 8);
      if (mobile.matches) return;
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      const ratio =
        maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
      fill.style.setProperty('--reading-progress', String(ratio));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  useEffect(() => {
    if (!touchHeaderOpen) return;
    const close = () => setTouchHeaderOpen(false);
    const onOutside = (event: globalThis.PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      )
        close();
    };
    window.addEventListener('scroll', close, { passive: true });
    window.addEventListener('pointerdown', onOutside);
    return () => {
      window.removeEventListener('scroll', close);
      window.removeEventListener('pointerdown', onOutside);
    };
  }, [touchHeaderOpen]);

  useEffect(() => {
    if (!menuOpen || menuLoaded) return;
    const preload = window.setTimeout(() => setMenuLoaded(true), 320);
    return () => window.clearTimeout(preload);
  }, [menuOpen, menuLoaded]);

  useEffect(() => {
    const image = backgrounds.current[previewIndex];
    if (previewIndex === 0 || (image?.complete && image.naturalWidth > 0)) {
      setBackgroundIndex(previewIndex);
    }
  }, [previewIndex]);

  const returnFromMenu: MouseEventHandler<HTMLAnchorElement> = (event) => {
    onReturnHome(event);
    if (event.defaultPrevented) menu.current?.close();
  };

  return (
    <>
      <header
        ref={header}
        className="home-header"
        data-touch-open={touchHeaderOpen || undefined}
      >
        <div className="home-header-progress" aria-hidden="true">
          <span ref={readingProgress} />
        </div>
        <button
          type="button"
          className="home-header-reveal"
          aria-label={
            touchHeaderOpen ? 'Ẩn thanh điều hướng' : 'Hiện thanh điều hướng'
          }
          aria-controls="home-header-row"
          aria-expanded={touchHeaderOpen}
          onClick={() => setTouchHeaderOpen((open) => !open)}
        />
        <div
          className="home-header-row"
          id="home-header-row"
          data-node-id="31429:18325"
        >
          <a href="/" aria-label="SALA – Trang chủ" onClick={onReturnHome}>
            <Asset name="dev/imgSalaId4C1.png" className="home-logo" eager />
          </a>
          <div className="home-header-actions">
            <HeaderLanguage
              value={language}
              onChange={setLanguage}
              tone="dark"
            />
            <button
              type="button"
              className="home-menu-trigger"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-controls="home-menu"
              aria-expanded={menuOpen}
              onClick={() => {
                setPreviewIndex(0);
                setBackgroundIndex(0);
                menu.current?.showModal();
                setMenuOpen(true);
              }}
            >
              <span className="home-menu-icon" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>
      </header>
      <dialog
        ref={menu}
        id="home-menu"
        className="home-menu"
        aria-label="Menu SALA"
        onClose={() => {
          setMenuOpen(false);
        }}
      >
        <div className="home-menu-backdrops" aria-hidden="true">
          {menuBackgrounds
            .slice(0, menuLoaded ? menuBackgrounds.length : 1)
            .map(([desktop, mobile], index) => (
              <picture
                key={desktop}
                data-visible={index === 0 || index === backgroundIndex}
              >
                <source
                  media="(max-width: 760px)"
                  srcSet={`/assets/dev/${mobile}`}
                />
                <img
                  ref={(image) => {
                    backgrounds.current[index] = image;
                  }}
                  src={`/assets/dev/${desktop}`}
                  alt=""
                  decoding="async"
                  fetchPriority="low"
                  onLoad={() => {
                    if (index === previewIndex) setBackgroundIndex(index);
                  }}
                />
              </picture>
            ))}
        </div>
        <div className="home-menu-header">
          <a href="/" aria-label="SALA – Trang chủ" onClick={returnFromMenu}>
            <Asset name="dev/imgSalaId4C1.png" className="home-menu-logo" />
          </a>
          <div className="home-menu-actions">
            <HeaderLanguage value={language} onChange={setLanguage} />
            <button
              type="button"
              aria-label="Đóng menu"
              onClick={() => menu.current?.close()}
            >
              <Asset name="dev/menu-close.svg" />
            </button>
          </div>
        </div>
        <div className="home-menu-content">
          <nav
            aria-label="Điều hướng chính"
            onPointerLeave={() => {
              if (menu.current?.open) setPreviewIndex(0);
            }}
          >
            <ol>
              {menuItems.map(({ label, href, external }, index) => {
                function onFocus(event: FocusEvent<HTMLElement>) {
                  if (!event.currentTarget.matches(':focus-visible')) return;
                  if (index > 0) setMenuLoaded(true);
                  setPreviewIndex(index);
                }

                function onBlur(event: FocusEvent<HTMLElement>) {
                  const nav = event.currentTarget.closest('nav');
                  if (!nav?.contains(event.relatedTarget)) setPreviewIndex(0);
                }

                const item = (
                  <>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {label}
                  </>
                );
                return (
                  <li
                    key={label}
                    data-preview={previewIndex === index}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'touch') return;
                      if (index > 0) setMenuLoaded(true);
                      setPreviewIndex(index);
                    }}
                  >
                    {href ? (
                      <a
                        className="home-menu-item"
                        href={href}
                        aria-current={index === 0 ? 'page' : undefined}
                        target={external ? '_blank' : undefined}
                        rel={external ? 'noopener' : undefined}
                        onFocus={onFocus}
                        onBlur={onBlur}
                        onClick={
                          external
                            ? () => menu.current?.close()
                            : returnFromMenu
                        }
                      >
                        {item}
                      </a>
                    ) : (
                      <button
                        className="home-menu-item"
                        type="button"
                        data-unavailable
                        onFocus={onFocus}
                        onBlur={onBlur}
                      >
                        {item}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
          <div className="home-menu-socials">
            {menuSocials.map(([label, icon]) => (
              <button key={label} type="button" data-unavailable>
                <Asset name={icon} alt={label} />
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}

const projectImageFolder = '/masterplan/assets/img/projects';
const apartmentTypes = ['commercial', 'residential'] as const;
type ApartmentType = (typeof apartmentTypes)[number];
type ApartmentFilter = 'all' | ApartmentType;
const apartmentOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'commercial', label: 'Căn hộ thương mại' },
  { value: 'residential', label: 'Căn hộ ở' },
] satisfies { value: ApartmentFilter; label: string }[];

const projectDetails = {
  Sarene: {
    subtitle: 'Kiến tạo trải nghiệm sống đa tầng',
    description:
      'Sarene kết hợp căn hộ cao cấp và phố thương mại tại phân khu Bắc Sala, kết nối không gian ở với các tiện ích và dịch vụ trong khu đô thị.',
  },
  Sarica: {
    subtitle: 'Căn hộ thấp tầng bên lâm viên',
    description:
      'Nằm cạnh Sarimi và tiếp giáp lâm viên sinh thái, Sarica Condominium có tầm nhìn về sông Sài Gòn và khu trung tâm thành phố.',
  },
  Sarina: {
    subtitle: 'Căn hộ thấp tầng gần Công viên Sala',
    description:
      'Sarina Condominium nằm gần đại lộ Mai Chí Thọ, liền kề khu nhà phố Sari Town và Công viên Sala. Khối đế thương mại kết nối với sân vườn và hồ bơi trên cao.',
  },
  Sarimi: {
    subtitle: 'Căn hộ bên tuyến phố thương mại',
    description:
      'Sarimi nằm trên trục Nguyễn Cơ Thạch, gần đại lộ Mai Chí Thọ và đối diện dãy nhà phố thương mại. Các cửa hàng và nhà hàng trong khu căn hộ phục vụ sinh hoạt hằng ngày.',
  },
  Sadora: {
    subtitle: 'Bốn tháp căn hộ ở Bắc Sala',
    description:
      'Sadora Apartment nằm phía Bắc đại lộ Mai Chí Thọ. Bốn tháp có hình khối lấy cảm hứng từ viên ngọc lục bảo, mở ra nhiều góc nhìn về Thủ Thiêm.',
  },
  'Sari Town': {
    subtitle: 'Nhà phố kết hợp ở và kinh doanh',
    description:
      'Sari Town là dãy nhà phố thương mại liền kề Sarina, Sarimi và Công viên Sala. Hành lang đi bộ dọc dãy phố kết nối các mặt bằng kinh doanh với khu dân cư.',
  },
  'Nhà phố Nguyễn Cơ Thạch': {
    subtitle: 'Nhà phố dọc trục Nguyễn Cơ Thạch',
    description:
      'Dãy nhà phố thương mại nằm dọc đường Nguyễn Cơ Thạch, gần giao lộ Mai Chí Thọ. Mỗi căn kết hợp không gian ở và kinh doanh, với lối tiếp cận ở cả phía trước và phía sau.',
  },
  'Saroma Villa': {
    subtitle: 'Biệt thự sinh thái biệt lập',
    description:
      'Saroma Villa gồm 177 biệt thự tiếp giáp lâm viên sinh thái Thủ Thiêm. Kiến trúc tân cổ điển kết hợp sân vườn và đường dạo nội khu, tạo không gian riêng tư cho cư dân.',
  },
  Savila: {
    subtitle: 'Bộ sưu tập Sky Villa tại Nam Sala',
    description:
      'Savila phát triển theo mô hình biệt thự trên cao tại phân khu Nam Sala. Các căn Sky Villa có thang máy và sảnh đón riêng, kết hợp khoảng xanh tại tiền sảnh.',
  },
};

const projectCategories: {
  label: string;
  projects: {
    name: keyof typeof projectDetails;
    image: string;
    photo?: boolean;
    apartmentTypes?: readonly ApartmentType[];
  }[];
}[] = [
  {
    label: 'Căn hộ',
    projects: [
      {
        name: 'Sarene',
        image: '/assets/dev/featured-sarene.png',
        apartmentTypes,
      },
      {
        name: 'Sarica',
        image: '/assets/dev/featured-sarica-photo.jpg',
        photo: true,
        apartmentTypes,
      },
      {
        name: 'Sarina',
        image: '/assets/dev/featured-sarina-photo.jpg',
        photo: true,
        apartmentTypes,
      },
      {
        name: 'Sarimi',
        image: '/assets/dev/featured-sarimi-photo.jpg',
        photo: true,
        apartmentTypes,
      },
      {
        name: 'Sadora',
        image: '/assets/dev/featured-sadora-photo.jpg',
        photo: true,
        apartmentTypes,
      },
    ],
  },
  {
    label: 'Nhà phố',
    projects: [
      {
        name: 'Sari Town',
        image: '/assets/dev/featured-saritown-photo.jpg',
        photo: true,
      },
      {
        name: 'Nhà phố Nguyễn Cơ Thạch',
        image: '/assets/dev/featured-nguyen-co-thach-photo.jpg',
        photo: true,
      },
    ],
  },
  {
    label: 'Biệt thự',
    projects: [
      {
        name: 'Saroma Villa',
        image: '/assets/dev/featured-saroma-street.webp',
      },
      {
        name: 'Saroma Villa',
        image: `${projectImageFolder}/saroma-villas.webp`,
      },
    ],
  },
  {
    label: 'Sky Villas',
    projects: [
      { name: 'Savila', image: '/assets/dev/featured-savila-front.jpg' },
      { name: 'Savila', image: `${projectImageFolder}/savila-01.webp` },
      { name: 'Savila', image: `${projectImageFolder}/savila-02.webp` },
      { name: 'Savila', image: `${projectImageFolder}/savila-03.webp` },
    ],
  },
];

export function Projects() {
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [apartmentFilter, setApartmentFilter] =
    useState<ApartmentFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [galleryInLoadRange, setGalleryInLoadRange] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const wheelTime = useRef(-Infinity);
  const category = projectCategories[categoryIndex];
  const showApartmentFilter = categoryIndex === 0;
  const projects =
    showApartmentFilter && apartmentFilter !== 'all'
      ? category.projects.filter((project) =>
          project.apartmentTypes?.includes(apartmentFilter),
        )
      : category.projects;
  const getProject = (index: number) =>
    projects.length
      ? projects[
          ((index % projects.length) + projects.length) % projects.length
        ]
      : undefined;
  const active = getProject(activeIndex);
  const details = active && projectDetails[active.name];

  function moveProject(direction: number) {
    setActiveIndex((index) => index + direction);
  }

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setGalleryInLoadRange(true);
        observer.disconnect();
      },
      { rootMargin: '900px 0px' },
    );
    observer.observe(gallery);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    function onWheel(event: WheelEvent) {
      if (
        projects.length === 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      )
        return;
      const now = performance.now();
      const gap = now - wheelTime.current;
      wheelTime.current = now;
      if (gap < 180) {
        event.preventDefault();
        return;
      }

      const direction = Math.sign(event.deltaY);
      const photoIndex =
        ((activeIndex % projects.length) + projects.length) % projects.length;
      const nextPhotoIndex = photoIndex + direction;
      if (nextPhotoIndex >= 0 && nextPhotoIndex < projects.length) {
        event.preventDefault();
        moveProject(direction);
        return;
      }

      // At the end of the selected tab, let this wheel event advance the page.
      if (direction > 0) {
        if (categoryIndex === 0 && apartmentFilter === 'all') {
          // Keep neighboring slides on the same track as the first image wraps in.
          moveProject(1);
        } else {
          setCategoryIndex(0);
          setApartmentFilter('all');
          setActiveIndex(0);
        }
      }
    }
    gallery.addEventListener('wheel', onWheel, { passive: false });
    return () => gallery.removeEventListener('wheel', onWheel);
  }, [activeIndex, apartmentFilter, categoryIndex, projects.length]);

  function startGesture(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function gestureDistance(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (start?.id !== event.pointerId) return 0;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    return Math.abs(x) > Math.abs(y) ? x : y;
  }

  function previewGesture(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    const distance = gestureDistance(event);
    const offset = Math.min(160, Math.max(-160, distance));
    event.currentTarget.dataset.dragging = '';
    event.currentTarget.style.setProperty('--project-drag', `${offset}px`);
  }

  function clearGesture(event: PointerEvent<HTMLDivElement>) {
    gesture.current = null;
    delete event.currentTarget.dataset.dragging;
    event.currentTarget.style.removeProperty('--project-drag');
  }

  function finishGesture(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    const distance = gestureDistance(event);
    clearGesture(event);
    if (Math.abs(distance) >= 40) moveProject(-Math.sign(distance));
  }

  return (
    <section
      id="projects"
      className="home-section home-project"
      data-node-id="33679:43018"
    >
      <div className="home-project-copy">
        <h2>Dự án nổi bật</h2>
        <div className="home-project-details">
          <div className="home-project-filters">
            {projectCategories.map(({ label }, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={index === categoryIndex}
                onClick={() => {
                  if (index === categoryIndex) return;
                  setCategoryIndex(index);
                  setApartmentFilter('all');
                  setActiveIndex(0);
                  wheelTime.current = -Infinity;
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="home-project-information">
            {showApartmentFilter && (
              <Select.Root<ApartmentFilter>
                items={apartmentOptions}
                value={apartmentFilter}
                modal={false}
                onValueChange={(value) => {
                  if (!value || value === apartmentFilter) return;
                  setApartmentFilter(value);
                  setActiveIndex(0);
                  wheelTime.current = -Infinity;
                }}
              >
                <Select.Trigger
                  className="home-project-apartment-filter"
                  aria-label="Loại căn hộ"
                >
                  <Select.Value />
                  <Select.Icon>
                    <Asset name="dev/register-select-chevron.svg" eager />
                  </Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner
                    className="home-project-apartment-positioner"
                    alignItemWithTrigger={false}
                    align="start"
                    sideOffset={4}
                  >
                    <Select.Popup className="home-project-apartment-popup">
                      <Select.List>
                        {apartmentOptions.map(({ value, label }) => (
                          <Select.Item key={value} value={value}>
                            <Select.ItemText>{label}</Select.ItemText>
                          </Select.Item>
                        ))}
                      </Select.List>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            )}
            <div aria-live="polite">
              {active && details ? (
                <>
                  <h3>{active.name}</h3>
                  <p className="home-project-subtitle">{details.subtitle}</p>
                  <p className="home-project-description">
                    {details.description}
                  </p>
                </>
              ) : (
                <p>Chưa có dự án thuộc loại căn hộ này.</p>
              )}
            </div>
          </div>
        </div>
        <button
          className="home-project-detail-button"
          type="button"
          disabled={!active}
          data-unavailable
        >
          Xem chi tiết dự án
        </button>
      </div>
      <div
        ref={galleryRef}
        className="home-project-gallery"
        role="region"
        aria-label="Ảnh dự án nổi bật"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            moveProject(event.key === 'ArrowRight' ? 1 : -1);
          }
        }}
        onPointerDown={startGesture}
        onPointerMove={previewGesture}
        onPointerUp={finishGesture}
        onLostPointerCapture={clearGesture}
        onDragStart={(event) => event.preventDefault()}
      >
        {[-2, -1, 0, 1, 2].map((position) => {
          const index = activeIndex + position;
          const project = getProject(index);
          if (!project) return null;
          return (
            <div
              className="home-project-slide"
              key={`${categoryIndex}:${apartmentFilter}:${index}`}
              data-position={position}
              style={{
                backgroundImage: `url(${projectPreviews[project.image]})`,
              }}
              aria-hidden={position !== 0 || undefined}
            >
              <img
                src={project.image}
                alt={`${project.photo ? 'Ảnh thực tế' : 'Phối cảnh'} ${project.name}`}
                loading={galleryInLoadRange ? 'eager' : 'lazy'}
                fetchPriority={
                  galleryInLoadRange && position === 0 ? 'high' : 'auto'
                }
                decoding="async"
                onLoad={(event) => {
                  event.currentTarget.dataset.loaded = '';
                }}
              />
              <div className="home-project-caption">
                <p>{project.name}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const articles = [
  ['img6.png', '13/01/2026', 'Đại Quang Minh giới thiệu Sarene tại Sala'],
  [
    'imgThumbnail.png',
    '28/11/2025',
    'Thiskyhall Sala đăng cai Diễn đàn Kinh tế Mùa Thu',
  ],
  [
    'imgThumbnail1.png',
    '20/05/2025',
    'Giao lưu nghệ thuật Vesak tại Thiskyhall Sala',
  ],
  [
    'imgThumbnail2.png',
    '09/04/2024',
    'Thiskyhall Sala đồng hành cùng Liên hoan Phim Quốc tế TP.HCM',
  ],
  [
    'imgThumbnail3.png',
    '19/01/2024',
    'Thiskyhall Sala ra mắt dịch vụ ẩm thực sự kiện',
  ],
];

export function News() {
  const listRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ pointer: number; y: number; scrollTop: number } | null>(
    null,
  );

  function updateListFade(list: HTMLUListElement) {
    const range = list.scrollHeight - list.clientHeight;
    const hasMore = range - list.scrollTop > 2;
    list.toggleAttribute('data-scrollable', range > 2);
    list.parentElement?.toggleAttribute('data-more', hasMore);
  }

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => updateListFade(list);
    const observer = new ResizeObserver(update);
    observer.observe(list);
    update();
    return () => observer.disconnect();
  }, []);

  function startDrag(event: PointerEvent<HTMLUListElement>) {
    const list = event.currentTarget;
    if (
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      list.scrollHeight <= list.clientHeight
    )
      return;
    drag.current = {
      pointer: event.pointerId,
      y: event.clientY,
      scrollTop: list.scrollTop,
    };
    list.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLUListElement>) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const list = event.currentTarget;
    const distance = start.y - event.clientY;
    if (Math.abs(distance) < 4 && !list.hasAttribute('data-dragging')) return;
    list.setAttribute('data-dragging', '');
    list.scrollTop = start.scrollTop + distance;
  }

  function endDrag(event: PointerEvent<HTMLUListElement>) {
    drag.current = null;
    event.currentTarget.removeAttribute('data-dragging');
  }

  return (
    <section
      id="news"
      className="home-section home-news"
      data-node-id="36065:37761"
    >
      <div className="home-news-heading">
        <div>
          <h2>Bảng tin khu đô thị</h2>
          <p>Cập nhật tin tức mới nhất về các dự án</p>
        </div>
        <button type="button" className="home-cta" data-unavailable>
          Xem tất cả
        </button>
      </div>
      <div className="home-news-layout">
        <article className="home-news-feature">
          <Asset name="dev/imgImage.png" className="home-cover" />
          <div>
            <time dateTime="2026-01-13">13/01/2026</time>
            <h3>Sala mở bán hai dự án Sarene và Savila</h3>
          </div>
        </article>
        <div className="home-news-list">
          <ul
            id="news-list"
            ref={listRef}
            aria-label="Danh sách tin tức Sala"
            tabIndex={0}
            onScroll={(event) => updateListFade(event.currentTarget)}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onLostPointerCapture={endDrag}
            onDragStart={(event) => event.preventDefault()}
          >
            {articles.map(([thumbnail, timestamp, headline]) => (
              <li key={headline}>
                <span className="home-news-thumbnail">
                  <Asset name={`dev/${thumbnail}`} />
                </span>
                <div>
                  <small>{timestamp}</small>
                  <h3>{headline}</h3>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
