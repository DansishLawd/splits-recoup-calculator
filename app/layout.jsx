export const metadata = {
  title: "Recoupment + Split Waterfall (Master + Publishing)",
  description: "Transparent calculator for master recoupment and publishing splits",
};

import "./globals.css";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
