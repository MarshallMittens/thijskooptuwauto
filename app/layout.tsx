import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thijs koopt uw auto | Meld je auto aan",
  description: "Meld je auto zorgvuldig aan met voertuiggegevens en foto’s. Thijskooptuwauto controleert de aanvraag en bespreekt mogelijke vervolgstappen.",
  icons: {
    icon: { url: "/favicon.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/favicon.png", sizes: "192x192", type: "image/png" },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl">
      <body>
        {children}
        <Script id="google-tag-manager-init" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        <Script
          id="google-tag-manager"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-M92M58DD"
          strategy="afterInteractive"
          async
        />
      </body>
    </html>
  );
}
