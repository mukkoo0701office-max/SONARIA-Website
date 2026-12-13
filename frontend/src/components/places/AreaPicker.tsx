"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FieldError } from "@/components/forms/FormParts";
import { getDictionary } from "@/data/dictionaries";
import { prefectures } from "@/data/prefectures";
import { tr, type Locale } from "@/lib/i18n";
import { loadPlaces, suggestMunicipalities, type Municipality, type PlacesData } from "@/lib/places/areas";

// 地域を選ぶ共通の部品（都道府県 → 市区町村の予測入力）。
// 講師検索・トップの簡易検索・講師登録（と変更）の地域欄で同じものを使う（claude-hub Issue #232 段階2・2026-12-13 運営者の決定）。
// - 都道府県はネイティブの select。市区町村は文字を打つと候補が出る（読み・区の名前でも出る）。候補から選んだときだけ値になる
// - 市区町村の一覧が読めないときは、都道府県だけで使える（その旨を出す）

export type AreaValue = { pref: string; muni: string | null };

type Props = {
  locale: Locale;
  idPrefix: string;
  value: AreaValue;
  onChange: (next: AreaValue) => void;
  /** 都道府県の select の「指定なし」の文言。無ければ「選んでください」（必須の欄） */
  allLabel?: string;
  /** 2 列に並べる（検索の絞り込み）か、縦に並べる（フォーム） */
  layout?: "row" | "stack";
  /** フォームの必須の印（都道府県だけが必須。市区町村は任意） */
  requiredMark?: React.ReactNode;
  prefError?: string | false | null;
  fieldClassName?: string;
  /** ラベルの見た目（フォームは太字 14px） */
  labelClassName?: string;
  /** 市区町村の「任意」の印（フォームの部品に合わせるとき） */
  optionalMark?: React.ReactNode;
};

export default function AreaPicker({ locale, idPrefix, value, onChange, allLabel, layout = "row", requiredMark, prefError, fieldClassName, labelClassName = "text-[13px] font-semibold", optionalMark }: Props) {
  const t = getDictionary(locale).areaPicker;
  const [data, setData] = useState<PlacesData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${idPrefix}-muni-list-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    let alive = true;
    loadPlaces().then((d) => {
      if (!alive) return;
      setData(d);
      setState(d ? "ready" : "error");
    });
    return () => {
      alive = false;
    };
  }, []);

  // 選ばれている市区町村の名前を入力欄に出す（URL から来たとき・都道府県を変えたとき）
  const selected = value.muni && data ? data.byCode.get(value.muni) ?? null : null;
  useEffect(() => {
    setText(selected ? selected.name : "");
  }, [selected?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  const options: Municipality[] = useMemo(
    () => (open && !(selected && text === selected.name) ? suggestMunicipalities(data, text, value.pref || null, 8) : []),
    [open, data, text, value.pref, selected],
  );
  const showList = open && options.length > 0;

  function choose(m: Municipality) {
    onChange({ pref: m.pref, muni: m.code });
    setText(m.name);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      setOpen(true);
      const n = options.length;
      setActive((i) => (event.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
    } else if (event.key === "Enter") {
      if (event.nativeEvent.isComposing) return; // 日本語の変換を確定する Enter では何もしない
      if (showList && active >= 0) {
        event.preventDefault();
        choose(options[active]);
      }
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  const field = fieldClassName ?? "w-full rounded-control border border-muted bg-card p-[13px] text-ink";
  const prefId = `${idPrefix}-pref`;
  const muniId = `${idPrefix}-muni`;
  const hintId = `${idPrefix}-muni-hint`;
  const errId = `${idPrefix}-pref-err`;

  return (
    <div className={layout === "row" ? "grid grid-cols-1 gap-x-3 gap-y-4 min-[421px]:grid-cols-2" : "grid gap-4"}>
      <div className="grid content-start gap-[7px]">
        <label htmlFor={prefId} className={labelClassName}>
          {t.prefecture} {requiredMark}
        </label>
        <select
          id={prefId}
          value={value.pref}
          onChange={(e) => {
            onChange({ pref: e.target.value, muni: null });
            setText("");
          }}
          aria-invalid={prefError ? true : undefined}
          aria-describedby={prefError ? errId : undefined}
          className={field}
        >
          <option value="">{allLabel ?? t.prefectureSelect}</option>
          {prefectures.map((p) => (
            <option key={p.code} value={p.code}>
              {tr(p, locale)}
            </option>
          ))}
        </select>
        <FieldError id={errId} text={prefError || false} />
      </div>

      <div className="grid content-start gap-[7px]">
        <label htmlFor={muniId} className={labelClassName}>
          {t.municipality} {optionalMark ?? <span className="text-[12px] font-normal text-muted">{t.optional}</span>}
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            id={muniId}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
            aria-describedby={hintId}
            autoComplete="off"
            disabled={state === "error"}
            value={text}
            placeholder={state === "loading" ? t.loading : t.municipalityPlaceholder}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setActive(-1);
              // 打ち直したら、候補から選び直すまで市区町村の指定を外す（都道府県はそのまま）
              if (value.muni) onChange({ pref: value.pref, muni: null });
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className={`${field} disabled:cursor-not-allowed disabled:bg-subtle`}
          />
          <ul
            id={listId}
            role="listbox"
            aria-label={t.municipality}
            hidden={!showList}
            onMouseDown={(e) => e.preventDefault()}
            className="absolute left-0 right-0 top-full z-20 mt-1 max-h-[min(50vh,22rem)] overflow-y-auto overscroll-contain rounded-card border border-line bg-card py-1 shadow-lg"
          >
            {options.map((m, i) => {
              const pref = prefectures.find((p) => p.code === m.pref);
              return (
                <li
                  key={m.code}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onClick={() => choose(m)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2 ${i === active ? "bg-subtle" : ""}`}
                >
                  <span className="min-w-0 truncate text-[15px]">{m.name}</span>
                  {!value.pref && pref && <span className="flex-none text-[12px] text-muted">{tr(pref, locale)}</span>}
                </li>
              );
            })}
          </ul>
        </div>
        <p id={hintId} className="text-[12px] leading-relaxed text-muted">
          {state === "error" ? t.unavailable : t.municipalityHint}
        </p>
      </div>
    </div>
  );
}
