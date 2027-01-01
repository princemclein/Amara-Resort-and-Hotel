import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "./style.css";
export const metadata = {
  title: "Amara Resort & Hotel | El Nido, Palawan",
  description: "Explore our island retreat and reserve your room in El Nido.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
