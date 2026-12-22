'use client';
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Dialog } from '@base-ui/react/dialog';
import {
  Sheet,
  SheetClose,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MapBirds } from './map-birds';
import { Asset } from './sections';
import { districts, amenities, type MapNode } from './map-data';

gsap.registerPlugin(useGSAP);

function Details({ node, mode }: { node: MapNode; mode: string }) {
  const [photo, setPhoto] = useState(0);
  const gallery = node.gallery ?? (node.image ? [node.image] : []);
  const isDistrict = mode === 'districts';
  const description =
    node.description ??
    (isDistrict
      ? `${node.name} là phân khu đô thị được định hướng với không gian sống hiện đại, kết nối thuận tiện và hệ tiện ích đồng bộ trong tổng thể Sala.`
      : `${node.name} bổ sung trải nghiệm sống tiện nghi cho cộng đồng Sala, với không gian thân thiện, đa chức năng và dễ dàng tiếp cận từ các phân khu.`);
  const stats =
    node.stats ??
    (isDistrict
      ? [
          ['12.800 m²', 'Diện tích khu đất'],
          ['03', 'Khối công trình'],
          ['360 căn', 'Quy mô dự kiến'],
          ['24+', 'Tiện ích nội khu'],
        ]
      : [
          ['~8.000 m²', 'Quy mô khuôn viên'],
          ['03', 'Khu chức năng'],
          ['08+', 'Không gian trải nghiệm'],
          ['12+', 'Hoạt động nổi bật'],
        ]);
  return (
    <>
      <div className="map-detail-header">
        <span>{isDistrict ? 'DỰ ÁN' : 'TIỆN ÍCH'}</span>
        <SheetClose aria-label="Đóng thông tin">
          <Asset name="map-imgFrame1.svg" />
        </SheetClose>
      </div>
      <div className="map-detail-body">
        <SheetTitle className="map-detail-title">
          {node.id === 'sarene' ? 'SARENE - Căn hộ thế hệ mới' : node.name}
        </SheetTitle>
        {gallery.length > 0 ? (
          <Asset
            name={gallery[photo]}
            alt={node.name}
            className="map-detail-photo"
          />
        ) : (
          <div
            className="map-detail-photo map-detail-photo-empty"
            aria-hidden="true"
          />
        )}
        <SheetDescription className="map-detail-description">
          {description}
        </SheetDescription>
        <details className="map-info" open>
          <summary>Thông tin chung</summary>
          <dl className="map-statistics">
            {stats.map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </details>
        {gallery.length > 1 && (
          <>
            <div className="map-gallery-heading">
              <h4>Hình ảnh ({gallery.length})</h4>
              <div className="arrow-pair">
                <button
                  aria-label="Ảnh trước"
                  onClick={() =>
                    setPhoto((photo + gallery.length - 1) % gallery.length)
                  }
                >
                  <Asset name="img1.svg" />
                </button>
                <button
                  aria-label="Ảnh tiếp theo"
                  onClick={() => setPhoto((photo + 1) % gallery.length)}
                >
                  <Asset name="img1.svg" />
                </button>
              </div>
            </div>
            <div className="map-thumbnails">
              {gallery.map((image, i) => (
                <button
                  aria-label={`Xem ảnh ${i + 1}`}
                  aria-pressed={photo === i}
                  onClick={() => setPhoto(i)}
                  key={image}
                >
                  <Asset name={image} />
                </button>
              ))}
            </div>
          </>
        )}
        <div className={'map-detail-cta ' + mode}>
          {isDistrict && (
            <>
              <span>Liên hệ</span>
              <p>Bạn quan tâm dự án này?</p>
            </>
          )}
          <SheetClose
            render={
              <a
                href="#contact"
                aria-label={isDistrict ? 'Nhận tư vấn' : 'Tìm hiểu thêm'}
              />
            }
          >
            {isDistrict ? 'Nhận tư vấn' : 'Tìm hiểu thêm'}
          </SheetClose>
        </div>
      </div>
    </>
  );
}
export function Location() {
  const [view, setView] = useState('area'),
    [mode, setMode] = useState('districts'),
    [selected, setSelected] = useState<MapNode | null>(null),
    [open, setOpen] = useState(false);
  const root = useRef<HTMLElement | null>(null),
    viewport = useRef<HTMLDivElement | null>(null),
    stage = useRef<HTMLDivElement | null>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  useGSAP(
    () => {
      if (view !== 'project') return;
      gsap.fromTo(
        '.project-map-image',
        { scale: 1.045, autoAlpha: 0.25 },
        { scale: 1, autoAlpha: 1, duration: 1.15, ease: 'power3.out' },
      );
      gsap.fromTo(
        '.map-node',
        { scale: 0, autoAlpha: 0 },
        {
          scale: 1,
          autoAlpha: 1,
          duration: 0.65,
          stagger: { each: 0.035, from: 'random' },
          ease: 'back.out(1.7)',
          clearProps: 'scale,opacity,visibility',
        },
      );
    },
    { scope: root, dependencies: [view, mode], revertOnUpdate: true },
  );
  const moveMap = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!stage.current || event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect(),
      x = (event.clientX - rect.left) / rect.width - 0.5,
      y = (event.clientY - rect.top) / rect.height - 0.5;
    stage.current.style.setProperty('--map-drift-x', `${x * -1.8}%`);
    stage.current.style.setProperty('--map-drift-y', `${y * -1.4}%`);
  };
  const resetMap = () => {
    stage.current?.style.setProperty('--map-drift-x', '0%');
    stage.current?.style.setProperty('--map-drift-y', '0%');
  };
  const [zoom, setZoom] = useState(1);
  const overview = useRef<HTMLDivElement>(null);
  const tab = view === 'area' ? 'area' : mode;
  const changeView = (value: unknown) => {
    setView(value === 'area' ? 'area' : 'project');
    setMode(value === 'amenities' ? 'amenities' : 'districts');
    setOpen(false);
    setSelected(null);
  };
  const toggleFullscreen = () => {
    const action = document.fullscreenElement
      ? document.exitFullscreen()
      : overview.current?.requestFullscreen();
    void action?.catch(() => undefined);
  };

  const nodes = mode === 'districts' ? districts : amenities;
  return (
    <section
      id="location"
      className="location section interactive-location"
      ref={root}
    >
      <Tabs value={tab} onValueChange={changeView}>
        <div className="home-map-heading">
          <h2>
            Sala - Tâm điểm kết nối
            <br />
            TOD tại Thủ Thiêm
          </h2>
          <p>
            Là tâm điểm tài chính - văn hóa mới, Thủ Thiêm đang bứt phá mạnh mẽ
            nhờ hạ tầng chiến lược và mạng lưới Metro TOD. Trong bức tranh đó,
            Khu đô thị Sala dần hoàn thiện hệ sinh thái đa kết nối, thiết lập
            chuẩn mực phát triển bền vững cho toàn khu vực.
          </p>
        </div>
        <TabsList className="home-map-tabs" aria-label="Chế độ bản đồ">
          <TabsTrigger value="area">Tổng quan</TabsTrigger>
          <TabsTrigger value="districts">Khu đô thị</TabsTrigger>
          <TabsTrigger value="amenities">Tiện ích</TabsTrigger>
        </TabsList>
        <TabsContent value="area">
          <div className="map" ref={overview}>
            <div
              className="home-map-image-layer"
              style={{ transform: `scale(${zoom})` }}
            >
              <Asset
                name="dev/imgTngQuannhNnProduction.png"
                className="map-image"
                alt="Bản đồ khu vực Thủ Thiêm"
              />
              <div
                className="map-pin"
                data-node-id="25404:1237"
                aria-label="Vị trí Khu đô thị Sala"
              >
                <span className="map-pin-disc" data-node-id="25404:1234">
                  <Asset name="imgPatternSala3.png" />
                </span>
                <Asset name="dev/imgVector69.svg" className="pin-tip" />
              </div>
            </div>
            <div className="home-map-tools">
              <button
                type="button"
                title="Phóng to"
                aria-label="Phóng to"
                onClick={() => setZoom((value) => Math.min(2, value + 0.25))}
              >
                <Asset name="dev/imgGlyphFill.svg" />
              </button>
              <button
                type="button"
                title="Thu nhỏ"
                aria-label="Thu nhỏ"
                onClick={() => setZoom((value) => Math.max(1, value - 0.25))}
              >
                <Asset name="dev/imgGlyphFill1.svg" />
              </button>
              <button
                type="button"
                title="Đặt lại bản đồ"
                aria-label="Đặt lại bản đồ"
                onClick={() => setZoom(1)}
              >
                <Asset name="dev/imgGlyphFill2.svg" />
              </button>
              <button
                type="button"
                title="Toàn màn hình"
                aria-label="Toàn màn hình"
                onClick={toggleFullscreen}
              >
                <Asset name="dev/imgGlyphFill3.svg" />
              </button>
            </div>
            <details className="home-map-legend">
              <summary>Chú thích bản đồ</summary>
              <Asset
                name="dev/imgHinhnh21.png"
                alt="Chú thích các tuyến đường và địa danh trên bản đồ"
              />
            </details>
            <aside className="area-map-card" aria-label="Đặc quyền di chuyển">
              <div className="area-map-card-body">
                <h3>Đặc quyền di chuyển</h3>
                <ul>
                  {[
                    'Cao tốc Thành phố Hồ Chí Minh - Long Thành - Dầu Giây',
                    'Khu Đô Thị Phú Mỹ Hưng, Quận 7',
                    'Sân bay quốc tế Tân Sơn Nhất',
                    'Trung Tâm CBD mới Thành Phố Thủ Đức',
                    'Sân bay quốc tế Long Thành',
                    'Chợ Bến Thành - CBD',
                  ].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="area-map-travel">
                <div>
                  <span>Di chuyển đến</span>
                  <p>
                    Chợ Bến Thành <i />
                  </p>
                </div>
                <strong>
                  5<small>PHÚT</small>
                </strong>
              </div>
            </aside>
          </div>
        </TabsContent>
        {view === 'project' && (
          <TabsContent value={mode}>
            <Sheet modal={false} open={open} onOpenChange={setOpen}>
              <div
                className={
                  'project-map ' + mode + ' ' + (open ? 'detail-open' : '')
                }
              >
                <div
                  className="project-map-viewport"
                  ref={viewport}
                  onPointerMove={moveMap}
                  onPointerLeave={resetMap}
                >
                  <div className="project-map-canvas">
                    <div className="project-map-stage" ref={stage}>
                      <Asset
                        name={
                          mode === 'districts'
                            ? 'imgImage155423.png'
                            : 'map-imgImage155424.png'
                        }
                        alt={
                          mode === 'districts'
                            ? 'Bản đồ phân khu Sala'
                            : 'Bản đồ tiện ích Sala'
                        }
                        className="project-map-image"
                      />
                      <MapBirds />
                      {nodes.map((node) => (
                        <button
                          key={node.id}
                          className={
                            'map-node ' +
                            (mode === 'districts'
                              ? 'district-node'
                              : 'amenity-node') +
                            (open && selected?.id === node.id ? ' active' : '')
                          }
                          style={{
                            left: `${node.x / 14.4}%`,
                            top: `${node.y / 6.2}%`,
                          }}
                          aria-label={`Xem ${node.name}`}
                          aria-haspopup="dialog"
                          aria-expanded={open && selected?.id === node.id}
                          onClick={(event) => {
                            lastTrigger.current = event.currentTarget;
                            setSelected(node);
                            setOpen(true);
                          }}
                        >
                          <span className="map-node-core">
                            {node.icon ? <Asset name={node.icon} /> : <i />}
                          </span>
                          <span className="map-node-label">{node.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {selected && (
                    <Dialog.Portal container={viewport}>
                      <Dialog.Popup
                        className="map-detail-panel"
                        finalFocus={lastTrigger}
                        aria-label={selected.name}
                      >
                        <div key={selected.id} className="map-panel-content">
                          <Details node={selected} mode={mode} />
                        </div>
                      </Dialog.Popup>
                    </Dialog.Portal>
                  )}
                </div>
              </div>
            </Sheet>
          </TabsContent>
        )}
      </Tabs>
    </section>
  );
}
