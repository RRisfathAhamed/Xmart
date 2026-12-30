import "@fontsource-variable/inter";
import "@fontsource-variable/montserrat";
import "./style.css";
import { settings } from "./db";
export async function generateMetadata() {
  const c = await settings();
  return {
    title: c.name + " | Mobile Phones & Accessories in Colombo",
    description: c.seoDescription,
  };
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const config = await settings();
  return (
    <html
      lang="en"
      data-theme={config.theme === "Dark" ? "dark" : "light"}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{if(location.pathname==="/"&&!sessionStorage.xmartIntro){sessionStorage.xmartIntro="1";const el=document.documentElement;el.dataset.intro="true";const skip=()=>delete el.dataset.intro;for(const ev of ["pointerdown","keydown","wheel","touchstart"])addEventListener(ev,skip,{once:true,passive:true});setTimeout(skip,4700)}const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}',
          }}
        />
      </head>
      <body>
        <div className="loader" aria-hidden>
          <div className="openingMark">
            <img src="/xmart-light.webp" className="xLight" alt="" />
            <img src="/xmart-dark.webp" className="xDark" alt="" />
            <div className="openingTrack" />
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
import "./design.css";
import "./premium.css";
import "./motion.css";
import "./refine.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "./a5.css";
import "./finish.css";
import "./office.css";
import "./media-library/library.css";
import "./workbench.css";
import "./console.css";
import "./experience.css";
import "./market.css";
import "./hero.css";
import "./polish.css";
