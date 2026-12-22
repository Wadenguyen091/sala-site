import { SheetClose, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Asset } from './sections';
import type { MapNode } from './map-data';

export const highlights: MapNode[] = [
  {id:'hospital',name:'Bệnh viện Quốc tế',x:966,y:185,image:'map-feature-1.png',description:'An tâm chăm sóc sức khỏe toàn diện'},
  {id:'buggy',name:'Hệ thống Buggy Mobility',x:809,y:295,image:'map-feature-2.png',description:'Kết nối đa tầng, mở rộng trải nghiệm'},
  {id:'clubhouse',name:'Clubhouse',x:497,y:287,image:'map-feature-3.png',description:'Tâm điểm kết nối cộng đồng tinh hoa'},
  {id:'school',name:'Trường học Quốc tế',x:350,y:159,image:'map-feature-4.png',description:'Nền tảng giáo dục cho thế hệ tương lai'},
];

export function MapHighlights({onSelect}:{onSelect:(node:MapNode)=>void}) {
  return <><div className="map-detail-header"><span>TIỆN ÍCH</span><SheetClose aria-label="Đóng thông tin"><Asset name="map-imgFrame1.svg"/></SheetClose></div><div className="map-detail-body"><SheetTitle className="map-detail-title">Tiện ích nổi bật</SheetTitle><SheetDescription className="sr-only">Khám phá tiện ích trong hệ sinh thái Sala</SheetDescription><div className="map-highlights">{highlights.map(node=><button key={node.id} onClick={()=>onSelect(node)}><Asset name={node.image!} alt={node.name}/><span><strong>{node.name}</strong><small>{node.description}</small></span></button>)}</div><div className="map-travel"><span>Di chuyển đến<br/>Chợ Bến Thành</span><strong>5<small>PHÚT</small></strong></div></div></>;
}
