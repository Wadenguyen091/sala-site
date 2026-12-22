import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'SALA — Bản giao hưởng tinh hoa',description:'Khu đô thị Sala. Hệ sinh thái sống tinh hoa tại trung tâm Thủ Thiêm.'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="vi"><body>{children}</body></html>;}
