/* oxlint-disable jsx-a11y/media-has-caption -- User-supplied video; no separate caption file provided. */
import { Asset, background } from './sections';
export { Film } from './film';
import { ContactForm } from './contact-form';

function ArrowPair(){return <div className="arrow-pair" aria-label="Điều hướng bản mẫu"><button type="button" aria-label="Trước" disabled><Asset name="img1.svg" /></button><button type="button" aria-label="Sau" disabled><Asset name="img1.svg" /></button></div>;}

export { Values } from './values-slider';
export { Location } from './mastermap';

export { Collection } from './collection';

export function Operator(){return <section id="operator" className="operator section"><div className="operator-image" style={background('img.png')}><Asset name="imgLogoThiso1.png" alt="THISO" /><div className="operator-progress"><span/></div></div><div className="operator-content"><div><h2>Đơn vị vận hành</h2><p>THISO đảm nhiệm vai trò kinh doanh, phân phối và quản lý vận hành các dự án bất động sản, đồng thời phát triển và vận hành hệ sinh thái thương mại - dịch vụ - tiện ích đô thị, với năng lực quản lý chuyên nghiệp và kinh nghiệm vận hành các tổ hợp quy mô lớn theo tiêu chuẩn cao cấp.</p><p>Lấy trải nghiệm người sử dụng làm trọng tâm, THISO bảo đảm chất lượng vận hành ổn định, đồng bộ và hiệu quả, đồng thời không ngừng nâng cao chất lượng dịch vụ, góp phần gia tăng chất lượng sống cho cư dân và khách hàng.</p></div><ArrowPair/></div></section>;}

const news=[
 ['img4.png','21 - 04 - 2026','Lễ khai trương Sales Gallery và hành trình phát triển mới Khu đô thị Sala'],
 ['img5.png','13 - 01 - 2026','Đại Quang Minh tái khởi động Khu đô thị Sala. Giới thiệu thế hệ sản phẩm mới tại trung tâm Đô thị mới Thủ Thiêm.'],
 ['img6.png','21 - 11 - 2025','KĐT Sala kiến tạo giá trị bền vững từ sự tận tâm'],
];
export function News(){return <section id="news" className="news section"><div className="section-heading"><h2>Bảng tin khu đô thị</h2><span className="pill">TẤT CẢ TIN TỨC</span></div><div className="news-grid">{news.map(([image,date,title])=><article className="news-card" key={image}><Asset name={image} alt={title}/><div className="news-meta"><span>Tin tức</span><span>{date}</span></div><h3>{title}</h3></article>)}</div></section>;}

export function Contact(){return <section className="contact-story"><div className="marina" aria-label="Bến du thuyền Sala"><Asset name="imgSection.png" alt="Không gian bến du thuyền và nhịp sống ven sông lúc hoàng hôn" /></div><section id="contact" className="contact"><div className="contact-panel"><h2>ĐĂNG KÝ<br/>NHẬN THÔNG TIN</h2><ContactForm/></div></section></section>;}

export function Footer(){return <footer id="footer-navigation" className="footer"><div className="footer-main"><div className="footer-brand"><a href="#home"><Asset name="imgSalaLogoNegative2.png" alt="SALA" className="footer-logo"/></a><div className="footer-social">{['imgSocialIcons3.svg','imgSocialIcons4.svg','imgSocialIcons5.svg'].map((image,i)=><a href="#contact" aria-label={['Kết nối Sala','Thông tin Sala','Liên hệ Sala'][i]} key={image} className="social-circle"><Asset name={image}/></a>)}</div></div><nav aria-label="Khám phá Sala"><h3>Khám phá</h3><a href="#vision">Tầm nhìn sống</a><a href="#projects">Dự án</a><a href="#collection">Sản phẩm</a><a href="#values">Tiện ích</a><a href="#film">Video Giới thiệu</a></nav><div className="footer-contact"><h3>Liên hệ</h3><div><p>Địa chỉ:</p><address>Sala Sales Gallery - Tầng 2, 12 Mai Chí Thọ,<br/>An Khánh, TP. HCM</address></div><div><p>Hotline:</p><a href="tel:+84911521515">(+84) 91 152 15 15</a></div></div></div><div className="footer-bottom"><p>© 2026 Wade Design</p><p>Concept 2.0</p></div></footer>;}




