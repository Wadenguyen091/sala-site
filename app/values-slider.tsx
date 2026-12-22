'use client';
import { useEffect, useState } from 'react';
import { Asset } from './sections';
import { Carousel, CarouselContent, CarouselItem, useCarousel, type CarouselApi } from '@/components/ui/carousel';

const values=[
 {title:<>Nền âm<br/>tự nhiên</>,image:'imgImage.svg',description:'Thiên nhiên, ánh sáng và kiến trúc tạo nên nền tảng cân bằng cho nhịp sống — an yên nhưng vẫn kết nối với năng lượng đô thị.'},
 {title:<>Dòng chảy<br/>trải nghiệm</>,image:'imgGroup1.svg',description:'Con người, cộng đồng, dịch vụ và tiện ích được kết nối liền mạch, tạo nên những trải nghiệm liên tục trong từng nhịp sống.'},
 {title:<>Dấu ấn<br/>phong cách sống</>,image:'imgImage1.svg',description:'Từ những trải nghiệm được chọn lọc và cộng đồng đa dạng, Sala hình thành một phong cách sống tinh tế, hiện đại và giàu cảm xúc — mang bản sắc riêng.'},
];
function Controls(){const {scrollPrev,scrollNext,canScrollPrev,canScrollNext}=useCarousel();return <div className="arrow-pair"><button onClick={scrollPrev} disabled={!canScrollPrev} aria-label="Giá trị trước"><Asset name="img1.svg"/></button><button onClick={scrollNext} disabled={!canScrollNext} aria-label="Giá trị tiếp theo"><Asset name="img1.svg"/></button></div>;}
export function Values(){const [api,setApi]=useState<CarouselApi>();const [selected,setSelected]=useState(4);
 useEffect(()=>{if(!api)return;const update=()=>setSelected(api.selectedScrollSnap());api.on('select',update);api.on('reInit',update);return()=>{api.off('select',update);api.off('reInit',update);};},[api]);
 return <section className="values" id="values"><Asset name="imgGroup10.svg" className="values-art"/><div className="values-heading"><h2>Những lớp giá trị<br/><span>làm nên bản giao hưởng</span></h2><p>Tại Sala, mỗi giá trị không tồn tại riêng lẻ. Thiên nhiên, không gian, trải nghiệm và con người được phối hợp để tạo nên một nhịp sống trọn vẹn — nơi mỗi lớp giá trị góp phần làm nên một bản giao hưởng tinh hoa.</p></div><Carousel className="values-carousel" opts={{align:'center',containScroll:false,loop:true,startIndex:4,duration:32}} setApi={setApi} aria-label="Những lớp giá trị Sala"><CarouselContent className="value-slides">{[...values,...values,...values].map((item,i)=><CarouselItem className="value-slide" key={`${item.image}-${i}`} aria-label={`${i%3+1} / 3`}><article className={'value-card '+(selected===i?'selected':'')}><button className="value-select" onClick={()=>api?.scrollTo(i)} aria-label={`Xem giá trị ${i%3+1}`} aria-pressed={selected===i}><h3>{item.title}</h3><Asset name={item.image} className="value-art"/></button><p>{item.description}</p></article></CarouselItem>)}</CarouselContent><Controls/><output className="sr-only" aria-live="polite">Giá trị {selected%3+1} trên 3</output></Carousel></section>;
}

