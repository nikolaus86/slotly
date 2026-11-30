import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Slotly | Booking SaaS",description:"Multi-tenant booking demo"};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="ru"><body>{children}</body></html>}
