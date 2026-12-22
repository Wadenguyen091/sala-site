export type MapNode={id:string;name:string;x:number;y:number;icon?:string;image?:string;description?:string;stats?:[string,string][];gallery?:string[]};
export const districts:MapNode[]=[
 {id:'sarene',name:'Sarene',x:969,y:147,image:'map-imgImage155359.png',description:'Dự án thuộc tổ hợp căn hộ cao cấp và phố thương mại thuộc Hệ sinh thái Sala Phân khu Bắc.',stats:[['16.319 m²','Diện tích khu đất'],['04','Tháp căn hộ'],['480 căn','Tổng số căn hộ'],['60 căn','Shop Apartment']],gallery:['map-imgImage155359.png','map-imgImage155360.png','map-imgImage155361.png']},
 {id:'sadora',name:'Sadora',x:763,y:115},
 {id:'sarina',name:'Sarina',x:673,y:259},
 {id:'sarimi',name:'Sarimi',x:366,y:238},
 {id:'saroma',name:'Saroma Villa',x:106,y:212,image:'imgHover.png'},
 {id:'sarica',name:'Sarica',x:278,y:302},
 {id:'saritown',name:'Saritown',x:845,y:319},
];
const kinds=[
 ['Công viên Sala','imgNature24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Chuỗi TTTM đa chức năng','imgShoppingCart24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Trường Quốc tế liên cấp','imgSchool24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Khách sạn siêu sang','imgDiamond24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Khách sạn cao cấp','imgBedroomParent24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Bến du thuyền','imgSailing24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Bệnh viện quốc tế','imgLocalHospital24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Chuỗi TTTM chủ đề kết hợp showroom','imgLocalMall24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Clubhouse II & III','imgApartment24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Trường Song ngữ Việt - Úc','imgDictionary24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Tháp đôi văn phòng A+','imgDomain24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Phức hợp TM-DV Thiso Sala','imgNightlife24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
 ['Cung Văn hóa Thiếu nhi','imgAttractions24DpE3E3E3Fill0Wght400Grad0Opsz241.svg'],
 ['Trạm Metro ngầm','imgSubway24DpE3E3E3Fill1Wght400Grad0Opsz241.svg'],
];
const positions=[[779,175],[836,175],[423,159],[966,185],[350,159],[1066,169],[633,177],[914,176],[1016,177],[1138,173],[350,239],[334,319],[809,295],[249,287]];
export const amenities:MapNode[]=positions.map(([x,y],i)=>({id:`amenity-${i}`,name:kinds[i][0],icon:kinds[i][1],x,y}));
amenities[12]={...amenities[12],id:'culture',image:'map-imgImage155362.png',description:'Không gian văn hóa, giáo dục và vui chơi dành cho trẻ em và gia đình, tích hợp các hoạt động học tập, sáng tạo, nghệ thuật và thể thao trong hệ sinh thái Sala.',stats:[['~20.000 m²','Quy mô khuôn viên'],['04','Khu chức năng'],['10+','Không gian hoạt động'],['20+','Hoạt động hàng tháng']],gallery:['map-imgImage155362.png','map-imgImage155363.png','map-imgImage155364.png','map-imgImage155365.png']};
