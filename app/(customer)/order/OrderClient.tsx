"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useCustomer } from "@/components/CustomerProvider";
import { useToast } from "@/components/ToastProvider";
import { formatIDR } from "@/lib/format";
import type { Lang, MenuItem, MenuOptionGroup, MenuPayload } from "@/lib/api-types";
import { localized, optionLabelsFor } from "@/lib/order-utils";
import { useMenuData } from "@/lib/use-menu";
import { useModalBack } from "@/lib/use-modal-back";
import { useLanguage } from "@/lib/i18n";

function OptionGroups({
  groups,
  selections,
  onSelect,
  lang,
  requiredLabel,
  namePrefix,
}: {
  groups: MenuOptionGroup[];
  selections: Record<string, string>;
  onSelect: (groupId: string, choiceId: string) => void;
  lang: Lang;
  requiredLabel: string;
  namePrefix: string;
}) {
  return (
    <div className="option-groups">
      {groups.map((group) => (
        <div className="option-group" key={group.id}>
          <h3>
            <span className="option-group-title">
              {localized(group.label, lang)}
              {group.required !== false ? (
                <span className="option-required">{requiredLabel}</span>
              ) : null}
            </span>
            <span className="option-count">
              {lang === "id"
                ? `Pilih 1 dari ${group.choices.length}`
                : `Pick 1 of ${group.choices.length}`}
            </span>
          </h3>
          <div className="option-choice-list">
            {group.choices.map((choice) => (
              <label
                className={`option-choice ${selections[group.id] === choice.id ? "is-selected" : ""}`}
                key={choice.id}
              >
                <span>{localized(choice.label, lang)}</span>
                <input
                  type="radio"
                  name={`${namePrefix}-${group.id}`}
                  checked={selections[group.id] === choice.id}
                  onChange={() => onSelect(group.id, choice.id)}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrderClient({ initialMenu }: { initialMenu: MenuPayload }) {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const { cart, cartCount, cartTotal, addToCart, updateLine, removeLine, openCart } = useCustomer();
  const { menu, categories: menuCategories, loading: menuLoading, error: menuError, reload: reloadMenu } = useMenuData(initialMenu);
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [customItem, setCustomItem] = useState<MenuItem | null>(null);
  const [customQty, setCustomQty] = useState(1);
  const [customNote, setCustomNote] = useState("");
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [detailClosing, setDetailClosing] = useState(false);
  const [customClosing, setCustomClosing] = useState(false);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [canScrollCarousel, setCanScrollCarousel] = useState(true);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0, ready: false });

  const modalOpen = Boolean(detailItem || customItem);

  useEffect(() => {
    document.body.classList.toggle("modal-open", modalOpen);
    return () => document.body.classList.remove("modal-open");
  }, [modalOpen]);

  useEffect(() => {
    document.title = `Menu · Kantin Mini`;
  }, [lang]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("cart") !== "open") return;
    openCart();
    params.delete("cart");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [openCart]);

  const menuName = (item: MenuItem) => localized(item.name, lang);
  const menuDesc = (item: MenuItem) => localized(item.desc, lang);

  const newMenuItems = useMemo(() => menu.filter((item) => item.isNew), [menu]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (activeCategory === "new") {
        if (!item.isNew) return false;
      } else if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (!query) return true;
      return `${menuName(item)} ${menuDesc(item)}`.toLowerCase().includes(query);
    });
  }, [activeCategory, search, lang, menu]);

  const groupedCategories = useMemo(() => {
    if (activeCategory === "new") {
      return filtered.length > 0
        ? [{ category: { id: "new", name: { id: "Menu Baru", en: "New Menu" } }, items: filtered }]
        : [];
    }

    const targetCategories =
      activeCategory === "all"
        ? menuCategories
        : menuCategories.filter((c) => c.id === activeCategory);

    const groups: {
      category: { id: string; name: { id: string; en: string }; icon?: string };
      items: MenuItem[];
    }[] = [];

    for (const cat of targetCategories) {
      const items = filtered.filter((item) => item.category === cat.id);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }

    const knownCategoryIds = new Set(menuCategories.map((c) => c.id));
    const uncategorized = filtered.filter((item) => !knownCategoryIds.has(item.category));
    if (uncategorized.length > 0 && (activeCategory === "all" || !targetCategories.length)) {
      groups.push({
        category: {
          id: "other",
          name: { id: "Lainnya", en: "Others" },
        },
        items: uncategorized,
      });
    }

    return groups;
  }, [activeCategory, menuCategories, filtered, search, newMenuItems]);

  const qtyFor = (menuId: string) =>
    cart.filter((line) => line.menuId === menuId).reduce((sum, line) => sum + line.qty, 0);

  const openDetail = (item: MenuItem) => {
    setDetailClosing(false);
    setDetailItem(item);
    setSelections({});
  };

  const openCustomize = (item: MenuItem, qty: number, note: string) => {
    setCustomClosing(false);
    setCustomItem(item);
    setCustomQty(qty);
    setCustomNote(note);
    setSelections({});
  };

  const closeDetail = () => {
    if (detailClosing) return;
    setDetailClosing(true);
    window.setTimeout(() => {
      setDetailItem(null);
      setDetailClosing(false);
    }, 300);
  };

  const closeCustom = () => {
    if (customClosing) return;
    setCustomClosing(true);
    window.setTimeout(() => {
      setCustomItem(null);
      setCustomClosing(false);
    }, 300);
  };

  const addItem = (item: MenuItem, qty: number, options: string[], note: string) => {
    addToCart({
      menuId: item.id,
      qty,
      options,
      note,
      name: item.name,
      image: item.image,
      price: item.price,
      optionLabels: optionLabelsFor(item, options),
    });
    toast(t("order.added"));
  };

  const incrementMenu = (item: MenuItem) => {
    if (item.options.length) {
      openCustomize(item, 1, "");
      return;
    }
    const lines = cart.filter((line) => line.menuId === item.id);
    if (!lines.length) {
      addItem(item, 1, [], "");
      return;
    }
    const line = lines[0];
    updateLine(line.lineId, { qty: line.qty + 1 });
  };

  const decrementMenu = (item: MenuItem) => {
    const lines = cart.filter((line) => line.menuId === item.id);
    if (!lines.length) return;
    const line = lines[lines.length - 1];
    const optionText =
      item.options.length && line.optionLabels?.length
        ? ` (${line.optionLabels.map((label) => localized(label, lang)).join(" · ")})`
        : "";
    if (line.qty > 1) updateLine(line.lineId, { qty: line.qty - 1 });
    else removeLine(line.lineId);
    if (item.options.length && optionText) {
      toast(
        lang === "id"
          ? `${menuName(item)}${optionText} dikurangi.`
          : `${menuName(item)}${optionText} decreased.`,
      );
    }
  };

  const addFromList = (item: MenuItem) => {
    if (!item.available) return;
    if (item.options.length) openCustomize(item, 1, "");
    else addItem(item, 1, [], "");
  };

  const areOptionsComplete = (item: MenuItem) =>
    item.options.every((group) => group.required === false || Boolean(selections[group.id]));

  const selectedOptionIds = (item: MenuItem) =>
    item.options.map((group) => selections[group.id]).filter(Boolean);

  const submitDetail = () => {
    if (!detailItem || !detailItem.available) return;
    if (detailItem.options.length) {
      if (!areOptionsComplete(detailItem)) return;
      addItem(detailItem, 1, selectedOptionIds(detailItem), "");
      closeDetail();
    } else {
      addItem(detailItem, 1, [], "");
    }
  };

  useModalBack(Boolean(detailItem || customItem), () => {
    if (customItem) closeCustom();
    else if (detailItem) closeDetail();
  });

  const confirmCustomize = () => {
    if (!customItem) return;
    if (!areOptionsComplete(customItem)) return;
    addItem(customItem, customQty, selectedOptionIds(customItem), customNote);
    closeCustom();
  };

  const categories = useMemo(
    () => [{ id: "all", name: { id: "Semua", en: "All" } }, ...menuCategories],
    [menuCategories],
  );

  const syncTabIndicator = useCallback(() => {
    const container = tabsRef.current;
    const activeBtn = tabRefs.current[activeCategory];
    if (!container || !activeBtn) return;
    const inset = 10;
    const left = activeBtn.offsetLeft + inset;
    const width = Math.max(0, activeBtn.offsetWidth - inset * 2);
    setIndicatorStyle({ left, width, ready: true });
    if (container.scrollWidth > container.clientWidth) {
      activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [activeCategory]);

  useLayoutEffect(() => {
    syncTabIndicator();
  }, [syncTabIndicator, lang, categories]);

  const syncCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollCarousel(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    syncCarouselScroll();
    window.addEventListener("resize", syncCarouselScroll);
    return () => window.removeEventListener("resize", syncCarouselScroll);
  }, [syncCarouselScroll, newMenuItems.length, activeCategory, search]);

  useEffect(() => {
    window.addEventListener("resize", syncTabIndicator);
    return () => window.removeEventListener("resize", syncTabIndicator);
  }, [syncTabIndicator]);

  return (
    <>
      <main className="cust-main order-main">
        <div className="order-container">
          <div className="order-intro">
            <h2>{t("order.title")}</h2>
            <p>{t("order.subtitle")}</p>
          </div>
        </div>

        <div className="order-sticky">
          <div className="order-sticky-inner">
            <div className="search-field">
              <Icon name="search" />
              <input
                className="input"
                type="search"
                autoComplete="off"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("order.searchPlaceholder")}
              />
            </div>
            <div className="category-tabs" ref={tabsRef} role="tablist" aria-label="Kategori menu">
              {categories.map((category) => (
                <button
                  ref={(el) => {
                    tabRefs.current[category.id] = el;
                  }}
                  className={`cat-tab ${activeCategory === category.id ? "is-active" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === category.id}
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                >
                  {localized(category.name, lang)}
                </button>
              ))}
              <span
                className="cat-tab-indicator"
                aria-hidden="true"
                style={{
                  transform: `translateX(${indicatorStyle.left}px)`,
                  width: `${indicatorStyle.width}px`,
                  opacity: indicatorStyle.ready ? 1 : 0,
                }}
              />
            </div>
          </div>
        </div>

        <div className="menu-list">
          {!menuLoading && !menuError && activeCategory === "all" && !search.trim() && newMenuItems.length > 0 ? (
            <section className="new-carousel-section" aria-labelledby="new-carousel-title">
              <div className="new-carousel-head">
                <h2 id="new-carousel-title" className="menu-category-title">
                  {lang === "id" ? "Menu Baru" : "New Menu"}{" "}
                  <span className="new-carousel-count">
                    ({newMenuItems.length} {lang === "id" ? "pilihan" : "picks"})
                  </span>
                </h2>
                <span
                  className={`new-carousel-hint new-carousel-swipe ${canScrollCarousel ? "" : "is-hidden"}`}
                  aria-hidden={!canScrollCarousel}
                >
                  <span>{lang === "id" ? "Geser" : "Swipe"}</span>
                  <Icon name="chevron-right" />
                </span>
              </div>
              <div
                className="new-carousel-track"
                ref={carouselRef}
                onScroll={syncCarouselScroll}
              >
                {newMenuItems.map((item) => {
                  const name = menuName(item);
                  const qty = qtyFor(item.id);
                  return (
                    <article
                      className={`new-card ${item.available ? "" : "is-soldout"}`}
                      key={`spotlight-${item.id}`}
                    >
                      <span className="new-card-ribbon">
                        <Icon name="sparkles" />
                        {t("order.newMenu")}
                      </span>
                      <button
                        className="new-card-media"
                        type="button"
                        onClick={() => openDetail(item)}
                        aria-label={name}
                      >
                        <img src={item.image} alt={name} width={800} height={800} decoding="async" />
                      </button>
                      <div className="new-card-body">
                        <button
                          className="new-card-title"
                          type="button"
                          onClick={() => openDetail(item)}
                        >
                          {name}
                        </button>
                        <div className="new-card-foot">
                          <strong>{formatIDR(item.price)}</strong>
                          {qty > 0 ? (
                            <div className="new-card-qty">
                              <button
                                type="button"
                                aria-label={`Kurangi ${name}`}
                                onClick={() => decrementMenu(item)}
                              >
                                <Icon name="minus" />
                              </button>
                              <span>{qty}</span>
                              <button
                                type="button"
                                aria-label={`Tambah ${name}`}
                                disabled={!item.available}
                                onClick={() => incrementMenu(item)}
                              >
                                <Icon name="plus" />
                              </button>
                            </div>
                          ) : (
                            <button
                              className="new-card-add"
                              type="button"
                              aria-label={`Tambah ${name}`}
                              disabled={!item.available}
                              onClick={() => addFromList(item)}
                            >
                              <Icon name="plus" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {menuLoading ? (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="refresh" /></span>
              <h2>{lang === "id" ? "Memuat menu…" : "Loading menu…"}</h2>
            </div>
          ) : menuError ? (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="alert" /></span>
              <h2>{lang === "id" ? "Menu gagal dimuat" : "Could not load menu"}</h2>
              <p>{menuError}</p>
              <button className="btn btn-primary btn-sm" type="button" onClick={() => void reloadMenu()}>
                {lang === "id" ? "Coba lagi" : "Try again"}
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="search" /></span>
              <h2>{t("order.empty")}</h2>
              <p>{t("order.emptyDesc")}</p>
            </div>
          ) : (
            groupedCategories.map((group) => {
              const categoryTitle = localized(group.category.name, lang);
              return (
                <section
                  className="menu-category-section"
                  key={group.category.id}
                  id={`cat-${group.category.id}`}
                  aria-labelledby={`cat-title-${group.category.id}`}
                >
                  <div className="menu-category-header">
                    <h2 id={`cat-title-${group.category.id}`} className="menu-category-title">
                      {categoryTitle}
                    </h2>
                  </div>
                  <div className="menu-category-items">
                    {group.items.map((item) => {
                      const name = menuName(item);
                      return (
                        <article
                          className={`menu-item ${item.available ? "" : "is-soldout"}`}
                          key={item.id}
                        >
                          <button className="menu-info" type="button" onClick={() => openDetail(item)}>
                            {item.popular || item.isNew ? (
                              <span className="menu-tags">
                                {item.isNew ? (
                                  <span className="menu-tag is-new">
                                    <Icon name="sparkles" />
                                    {t("order.newMenu")}
                                  </span>
                                ) : null}
                                {item.popular ? (
                                  <span className="menu-tag">
                                    <Icon name="flame" />
                                    {t("order.favorite")}
                                  </span>
                                ) : null}
                              </span>
                            ) : null}
                            <span className="menu-title">{name}</span>
                            <span className="menu-desc">{menuDesc(item)}</span>
                            <span className="menu-price">
                              <strong>{formatIDR(item.price)}</strong>
                              {item.options.length ? (
                                <span className="menu-variant-hint">
                                  · {lang === "id" ? "Pilih varian" : "Custom options"}
                                </span>
                              ) : null}
                            </span>
                          </button>
                          <div className="menu-media">
                            <button
                              className="menu-image-button"
                              type="button"
                              aria-label={name}
                              onClick={() => openDetail(item)}
                            >
                              <img src={item.image} alt={name} width={800} height={800} decoding="async" />
                            </button>
                            {!item.available ? <span className="soldout-label">{t("order.soldOut")}</span> : null}
                            {qtyFor(item.id) > 0 ? (
                              <div className="menu-qty">
                                <button type="button" aria-label={t("common.qty")} onClick={() => decrementMenu(item)}>
                                  <Icon name="minus" />
                                </button>
                                <span>{qtyFor(item.id)}</span>
                                <button type="button" aria-label={t("order.add")} onClick={() => incrementMenu(item)}>
                                  <Icon name="plus" />
                                </button>
                              </div>
                            ) : (
                              <button
                                className="menu-add"
                                type="button"
                                disabled={!item.available}
                                aria-label={`${t("order.add")} ${name}`}
                                onClick={() => addFromList(item)}
                              >
                                <Icon name="plus" />
                                <span>{t("order.add")}</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </main>

      {cartCount > 0 ? (
        <div className="cart-bar is-visible" aria-live="polite">
          <div className="bar-inner">
            <div className="cart-bar-copy">
              <span className="cart-bar-count" aria-hidden="true">
                <Icon name="bag" />
              </span>
              <span className="cart-bar-text">
                <small>{t("common.items", { count: cartCount })}</small>
                <strong>{formatIDR(cartTotal)}</strong>
              </span>
            </div>
            <Link className="btn" href="/checkout">
              <span>{t("order.viewCart")}</span>
              <Icon name="arrow-right" />
            </Link>
          </div>
        </div>
      ) : null}

      {detailItem ? (
        <div
          className={`cust-modal is-open ${detailClosing ? "is-closing" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-name"
          onClick={(event) => { if (event.target === event.currentTarget) closeDetail(); }}
        >
          <div className={`sheet detail-sheet ${detailItem.options.length ? "has-options" : ""}`}>
            <button
              className="sheet-close"
              type="button"
              aria-label={t("common.close")}
              onClick={closeDetail}
            >
              <Icon name="x" />
            </button>
            <div className="detail-scroll">
              <div className="sheet-media">
                <img src={detailItem.image} alt={menuName(detailItem)} />
              </div>
              <div className="sheet-body detail-body">
                <h2 id="detail-name">{menuName(detailItem)}</h2>
                <span className="sheet-price">{formatIDR(detailItem.price)}</span>
                <p className="sheet-desc">{menuDesc(detailItem)}</p>
                {detailItem.options.length ? (
                  <div className="sheet-section">
                    <OptionGroups
                      groups={detailItem.options}
                      selections={selections}
                      onSelect={(groupId, choiceId) =>
                        setSelections((current) => ({ ...current, [groupId]: choiceId }))
                      }
                      lang={lang}
                      requiredLabel={t("order.required")}
                      namePrefix="detail-group"
                    />
                    <div className="cust-note">
                      <Icon name="check" />
                      <span>{t("order.requiredHint")}</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            <div className="sheet-footer">
              {!detailItem.available ? (
                <button className="btn btn-primary" type="button" disabled>
                  {t("order.soldOut")}
                </button>
              ) : detailItem.options.length ? (
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={!areOptionsComplete(detailItem)}
                  onClick={submitDetail}
                >
                  {t("order.addToCart")}
                </button>
              ) : qtyFor(detailItem.id) > 0 ? (
                <div className="sheet-qty" aria-live="polite">
                  <button type="button" aria-label="Kurangi jumlah" onClick={() => decrementMenu(detailItem)}>
                    <Icon name="minus" />
                  </button>
                  <span>{qtyFor(detailItem.id)}</span>
                  <button type="button" aria-label="Tambah jumlah" onClick={() => incrementMenu(detailItem)}>
                    <Icon name="plus" />
                  </button>
                </div>
              ) : (
                <button className="btn btn-primary" type="button" onClick={submitDetail}>
                  {t("order.addToCart")}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {customItem ? (
        <div
          className={`cust-modal is-open ${customClosing ? "is-closing" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-title"
          onClick={(event) => { if (event.target === event.currentTarget) closeCustom(); }}
        >
          <div className="sheet customize-sheet">
            <div className="sheet-head">
              <div>
                <h2 id="custom-title">{t("order.chooseOptions")}</h2>
                <p>{menuName(customItem)} · {formatIDR(customItem.price)}</p>
              </div>
              <button
                className="sheet-close"
                type="button"
                aria-label={t("common.close")}
                onClick={closeCustom}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="sheet-body">
              <OptionGroups
                groups={customItem.options}
                selections={selections}
                onSelect={(groupId, choiceId) =>
                  setSelections((current) => ({ ...current, [groupId]: choiceId }))
                }
                lang={lang}
                requiredLabel={t("order.required")}
                namePrefix="group"
              />
              <div className="cust-note">
                <Icon name="check" />
                <span>{t("order.requiredHint")}</span>
              </div>
            </div>
            <div className="sheet-footer">
              <button
                className="btn btn-primary"
                type="button"
                disabled={!areOptionsComplete(customItem)}
                onClick={confirmCustomize}
              >
                {t("order.confirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
