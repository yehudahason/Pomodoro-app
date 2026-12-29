import { useRef } from "react";
import { Outlet } from "react-router-dom";
import { useTheme } from "./ThemeProvider";
import { modeLabels } from "./types/types";
import type { Mode } from "./types/types";
import Footer from "./components/Footer";
import SettingsModal from "./components/SettingModal";
import { assetUrl } from "./utils/assetUrl";

const modes: Mode[] = ["pomodoro", "short", "long"];

const Layout = () => {
  const { color, font, showSetting, setShowSetting, mode, selectMode } = useTheme();
  const settingsTrigger = useRef<HTMLButtonElement>(null);

  return (
    <div className={`app-wrapper ${font} theme-${color.toLowerCase()}`}>
      <header className="app-header">
        <h1>pomodoro</h1>
        <div className="mode-group" role="group" aria-label="Timer mode">
          {modes.map((item) => (
            <button
              key={item}
              type="button"
              className="btn"
              aria-pressed={mode === item}
              onClick={() => selectMode(item)}
            >
              {modeLabels[item]}
            </button>
          ))}
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="app-footer">
        <button
          type="button"
          ref={settingsTrigger}
          aria-label="Open settings"
          aria-haspopup="dialog"
          aria-expanded={showSetting}
          className="setting-btn"
          onClick={() => setShowSetting(true)}
        >
          <img src={assetUrl("icon-settings.svg")} alt="" />
        </button>
        <Footer />
      </footer>
      {showSetting && <SettingsModal openerRef={settingsTrigger} />}
    </div>
  );
};

export default Layout;
