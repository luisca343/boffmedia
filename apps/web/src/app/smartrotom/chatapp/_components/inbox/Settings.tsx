"use client";
import { useTranslations } from "next-intl";
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme";
import { useBlocks } from "../../_hooks/useBlocks";
import { useChatSettings } from "../../_stores/useChatSettings";
import { DEFAULT_INK_ID, INKS, type ChatSkin } from "../../_utils/inks";
import { Ic, PlayerAv } from "../ui";

const SKINS: ChatSkin[] = ["clasico", "puerto"];

/** Ajustes: Estilo, Tinta, Tema (read only: it follows SmartRotom), Enter para enviar and Sonidos. */
export function Settings({ onBack, onFlash }: { onBack: () => void; onFlash: (text: string) => void }) {
  const t = useTranslations("chatapp");
  const mode = useRotomMode();
  const { skin, inkId, enterToSend, sounds, setSkin, setInk, setEnterToSend, setSounds } = useChatSettings();
  const activeInk = inkId ?? DEFAULT_INK_ID[skin];
  const { blocked, unblock, pending } = useBlocks(onFlash);

  return (
    <>
      <div className="sec" style={{ padding: "12px 16px 6px" }}>
        <button type="button" className="btn sm" onClick={onBack}>
          <Ic name="back" className="s" />
          {t("settings.back")}
        </button>
      </div>
      <div className="list scroll">
        <div className="set">
          <section>
            <h4>{t("settings.style")}</h4>
            <div className="skins" role="radiogroup" aria-label={t("settings.styleLabel")}>
              {SKINS.map((id) => (
                <button key={id} type="button" className="pick skin" role="radio" aria-checked={skin === id} onClick={() => setSkin(id)}>
                  <span className={`sprev ${id}`} aria-hidden="true">
                    <i />
                    <i />
                  </span>
                  <span className="tx">
                    <b>{t(`settings.skin.${id}.name`)}</b>
                    <span>{t(`settings.skin.${id}.desc`)}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h4>{t("settings.ink")}</h4>
            <div className="inks" role="radiogroup" aria-label={t("settings.inkLabel")}>
              {INKS.map((k) => (
                <button key={k.id} type="button" className="inkb" role="radio" aria-checked={activeInk === k.id} onClick={() => setInk(k.id)}>
                  <i style={{ background: k.hex }} />
                  {t(`settings.inkName.${k.id}`)}
                </button>
              ))}
            </div>
            <p className="note" style={{ marginTop: 8 }}>
              {t("settings.inkNote")}
            </p>
          </section>
          <section>
            <h4>{t("settings.theme")}</h4>
            <div className="line">
              <span className="tx">
                {mode === "dark" ? t("settings.themeNight") : t("settings.themeDay")}
                <span className="d">{t("settings.themeNote")}</span>
              </span>
            </div>
          </section>
          <section>
            <h4>{t("settings.writing")}</h4>
            <div className="line">
              <span className="tx">
                {t("settings.enter")}
                <span className="d">{enterToSend ? t("settings.enterOn") : t("settings.enterOff")}</span>
              </span>
              <button type="button" className="sw" role="switch" aria-checked={enterToSend} aria-label={t("settings.enter")} onClick={() => setEnterToSend(!enterToSend)} />
            </div>
            <div className="line">
              <span className="tx">
                {t("settings.sounds")}
                <span className="d">{t("settings.soundsNote")}</span>
              </span>
              <button type="button" className="sw" role="switch" aria-checked={sounds} aria-label={t("settings.sounds")} onClick={() => setSounds(!sounds)} />
            </div>
            <p className="note">{t("settings.deviceNote")}</p>
          </section>
          <section>
            <h4>{t("settings.blocked")}</h4>
            {blocked.map((b) => (
              <div key={b.uuid} className="line">
                <PlayerAv uuid={b.uuid} size="s36" />
                <span className="tx">
                  <b>{b.username}</b>
                </span>
                <button type="button" className="btn sm" disabled={pending} onClick={() => void unblock(b.uuid, b.username)}>
                  {t("block.unblock")}
                </button>
              </div>
            ))}
            {blocked.length === 0 && <p className="note">{t("settings.blockedNone")}</p>}
          </section>
        </div>
      </div>
    </>
  );
}
