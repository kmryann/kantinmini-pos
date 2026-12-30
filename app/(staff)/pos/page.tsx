"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/ToastProvider";
import { api } from "@/lib/api-client";
import type { MenuItem, Order } from "@/lib/api-types";
import { formatIDR, formatTime } from "@/lib/format";
import { localized, optionLabelsFor, orderItemSummary } from "@/lib/order-utils";
import { useMenuData } from "@/lib/use-menu";
import { useLanguage } from "@/lib/i18n";

type PosLine = { lineId: string; menuId: string; qty: number; options: string[]; note: string };

const signature = (line: Omit<PosLine, "lineId"> | PosLine) =>
  JSON.stringify({
    menuId: line.menuId,
    options: [...(line.options || [])].sort(),
    note: (line.note || "").trim().toLowerCase(),
  });

export default function PosPage() {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const { menu, categories: menuCategories, loading: menuLoading, error: menuError, reload: reloadMenu } = useMenuData();
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<"dine-in" | "takeaway">("dine-in");
  const [table, setTable] = useState("3");
  const [customer, setCustomer] = useState("");
  const [customerError, setCustomerError] = useState(false);
  const [payment, setPayment] = useState<"Cash" | "QRIS">("Cash");
  const [cashReceived, setCashReceived] = useState("");
  const [cashError, setCashError] = useState(false);
  const [items, setItems] = useState<PosLine[]>([]);
  const [orderOpen, setOrderOpen] = useState(false);
  const [optionItem, setOptionItem] = useState<MenuItem | null>(null);
  const [optionSelections, setOptionSelections] = useState<Record<string, string>>({});
  const [optionNote, setOptionNote] = useState("");
  const [noteLineId, setNoteLineId] = useState<string | null>(null);
  const [noteValue, setNoteValue] = useState("");
  const [qrisOrder, setQrisOrder] = useState<Order | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [receiptWidth, setReceiptWidth] = useState("80");
  const [successOpen, setSuccessOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const customerInputRef = useRef<HTMLInputElement | null>(null);
  const cashInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.title = "POS · Kantin Mini";
  }, [lang]);

  useEffect(() => {
    api
      .printSettings()
      .then((settings) => setReceiptWidth(settings.receiptWidth || "80"))
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.body.classList.toggle("pos-order-open", orderOpen);
    return () => document.body.classList.remove("pos-order-open");
  }, [orderOpen]);

  const anyModal = Boolean(optionItem || noteLineId || qrisOrder || successOpen || receiptOrder);
  useEffect(() => {
    document.body.classList.toggle("modal-open", anyModal);
    return () => document.body.classList.remove("modal-open");
  }, [anyModal]);

  const categories = [{ id: "all", name: { id: "Semua", en: "All" } }, ...menuCategories];
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menu.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) return false;
      if (!query) return true;
      return `${localized(item.name, lang)} ${localized(item.desc, lang)}`
        .toLowerCase()
        .includes(query);
    });
  }, [activeCategory, search, lang, menu]);

  const total = useMemo(
    () =>
      items.reduce((sum, line) => {
        const item = menu.find((entry) => entry.id === line.menuId);
        return sum + (item ? item.price : 0) * line.qty;
      }, 0),
    [items, menu],
  );
  const itemCount = items.reduce((sum, line) => sum + line.qty, 0);
  const hasCashInput = cashReceived.trim() !== "";
  const cashAmount = hasCashInput ? Number(cashReceived) : 0;
  const isCashShort = payment === "Cash" && hasCashInput && total > 0 && cashAmount < total;
  const change = Math.max(0, cashAmount - total);
  const shortAmount = Math.max(0, total - cashAmount);
  const tableLabel = `${t("label.table")} ${String(table).padStart(2, "0")}`;
  const optionComplete = optionItem
    ? optionItem.options.every((group) => optionSelections[group.id])
    : false;

  const addLine = (item: MenuItem, qty: number, options: string[], note: string) => {
    setItems((current) => {
      const candidate = { menuId: item.id, qty, options, note };
      const target = signature(candidate);
      const existing = current.find((line) => signature(line) === target);
      if (existing) {
        return current.map((line) =>
          line.lineId === existing.lineId ? { ...line, qty: line.qty + qty } : line,
        );
      }
      return [
        {
          ...candidate,
          lineId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        },
        ...current,
      ];
    });
  };

  const decreaseItem = (item: MenuItem) => {
    const target = items.find((line) => line.menuId === item.id);
    if (!target) return;

    setItems((current) => {
      const match = current.find((line) => line.lineId === target.lineId);
      if (!match) return current;
      if (match.qty <= 1) {
        return current.filter((line) => line.lineId !== target.lineId);
      }
      return current.map((line) =>
        line.lineId === target.lineId ? { ...line, qty: line.qty - 1 } : line,
      );
    });

    if (item.options.length > 0) {
      const variantLabel = optionLabelsFor(item, target.options)
        .map((label) => localized(label, lang))
        .join(", ");
      const itemName = localized(item.name, lang);
      toast(
        variantLabel
          ? `Dikurangi 1× ${itemName} (${variantLabel})`
          : `Dikurangi 1× ${itemName}`,
      );
    }
  };

  const openOptions = (item: MenuItem) => {
    setOptionItem(item);
    setOptionSelections({});
    setOptionNote("");
  };

  const resetOrder = () => {
    setItems([]);
    setCustomer("");
    setCustomerError(false);
    setCashReceived("");
    setCashError(false);
    setPayment("Cash");
    setOrderType("dine-in");
    setTable("3");
  };

  const showSuccess = (order: Order) => {
    setLastOrder(order);
    setSuccessOpen(true);
    setOrderOpen(false);
    setQrisOrder(null);
    resetOrder();
  };

  const submitPayment = async () => {
    if (!items.length) return;
    const trimmedCustomer = customer.trim();
    if (!trimmedCustomer) {
      setCustomerError(true);
      customerInputRef.current?.focus();
      toast(t("pos.customerRequired"), "error");
      return;
    }
    if (payment === "Cash" && (!hasCashInput || cashAmount < total)) {
      setCashError(true);
      cashInputRef.current?.focus();
      toast(t("pos.cashShort"), "error");
      return;
    }
    setCustomerError(false);
    setCashError(false);
    setSubmitting(true);
    try {
      const order = await api.createPosOrder({
        customer: trimmedCustomer,
        type: orderType,
        table: orderType === "dine-in" ? Number(table) : null,
        items: items.map((line) => ({
          menuId: line.menuId,
          qty: line.qty,
          options: line.options,
          note: line.note,
        })),
        payment,
      });
      if (payment === "QRIS") {
        setQrisOrder(order);
        return;
      }
      showSuccess(order);
    } catch (error: any) {
      toast(error?.message || "Pesanan gagal dibuat.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const receiptTypeLabel = (order: Order) =>
    order.type === "takeaway"
      ? t("label.takeaway")
      : `${t("label.dineIn")} · ${t("label.table")} ${String(order.table || 1).padStart(2, "0")}`;

  const receiptItemRows = (order: Order, withPrice: boolean) =>
    order.items.map((item, index) => (
      <div className="receipt-line" key={`${item.menuId}-${index}`}>
        <span>
          {localized(item.name, lang)} × {item.qty}
          {orderItemSummary(item, lang) ? <><br /><small>{orderItemSummary(item, lang)}</small></> : null}
          {item.note ? <><br /><small>{item.note}</small></> : null}
        </span>
        {withPrice ? <span>{formatIDR(item.price * item.qty)}</span> : null}
      </div>
    ));

  const receiptStatus = (order: Order) =>
    order.paymentStatus === "paid"
      ? t("label.paid")
      : order.paymentStatus === "expired"
        ? t("label.expired")
        : order.paymentStatus === "cancelled"
          ? t("label.cancelled")
          : t("label.pending");

  const simulateQris = async () => {
    if (!qrisOrder) return;
    try {
      const updated = await api.updateOrder(qrisOrder.id, "mark-paid");
      showSuccess(updated);
    } catch (error: any) {
      toast(error?.message || "Pembayaran gagal diproses.", "error");
    }
  };

  return (
    <>
      <div className="pos-layout">
        <section className="pos-menu-panel" aria-label="Menu">
          <div className="pos-toolbar">
            <div className="pos-search">
              <Icon name="search" />
              <input
                className="input"
                type="search"
                autoComplete="off"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("pos.searchPlaceholder")}
              />
            </div>
          </div>
          <div className="pos-categories">
            {categories.map((category) => (
              <button
                className={`pos-cat ${activeCategory === category.id ? "is-active" : ""}`}
                type="button"
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
              >
                {localized(category.name, lang)}
              </button>
            ))}
          </div>
          <div className="pos-menu-scroll">
            <div className="menu-grid">
              {menuLoading ? (
                <div className="empty-state" style={{ gridColumn: "1/-1" }}>
                  <span className="empty-icon"><Icon name="refresh" /></span>
                  <h3>{lang === "id" ? "Memuat menu…" : "Loading menu…"}</h3>
                </div>
              ) : menuError ? (
                <div className="empty-state" style={{ gridColumn: "1/-1" }}>
                  <span className="empty-icon"><Icon name="alert" /></span>
                  <h3>{lang === "id" ? "Menu gagal dimuat" : "Could not load menu"}</h3>
                  <button className="btn btn-primary btn-sm" type="button" onClick={() => void reloadMenu()}>
                    {lang === "id" ? "Coba lagi" : "Try again"}
                  </button>
                </div>
              ) : filtered.length === 0 ? (
                <div className="empty-state" style={{ gridColumn: "1/-1" }}>
                  <span className="empty-icon"><Icon name="search" /></span>
                  <h3>{t("menus.empty")}</h3>
                </div>
              ) : (
                filtered.map((item) => {
                  const itemQty = items.reduce(
                    (sum, line) => (line.menuId === item.id ? sum + line.qty : sum),
                    0,
                  );
                  return (
                    <article
                      className={`pos-menu-card ${item.available ? "" : "is-soldout"} ${itemQty > 0 ? "is-in-order" : ""}`}
                      key={item.id}
                    >
                      <div className="pos-menu-image">
                        <img src={item.image} alt={localized(item.name, lang)} width={800} height={800} decoding="async" />
                      </div>
                      <div className="pos-menu-copy">
                        <h3>{localized(item.name, lang)}</h3>
                        <p>{formatIDR(item.price)}</p>
                        {!item.available ? <small>{t("label.soldOut")}</small> : null}
                      </div>
                      {itemQty > 0 && item.available ? (
                        <div className="pos-card-qty" aria-label={`Jumlah ${localized(item.name, lang)}`}>
                          <button
                            type="button"
                            aria-label={`Kurangi ${localized(item.name, lang)}`}
                            onClick={() => decreaseItem(item)}
                          >
                            <Icon name="minus" />
                          </button>
                          <span>{itemQty}</span>
                          <button
                            type="button"
                            aria-label={`${t("action.add")} ${localized(item.name, lang)}`}
                            onClick={() => {
                              if (item.options.length) openOptions(item);
                              else addLine(item, 1, [], "");
                            }}
                          >
                            <Icon name="plus" />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="pos-add"
                          type="button"
                          disabled={!item.available}
                          aria-label={`${t("action.add")} ${localized(item.name, lang)}`}
                          onClick={() => {
                            if (!item.available) return;
                            if (item.options.length) openOptions(item);
                            else addLine(item, 1, [], "");
                          }}
                        >
                          <Icon name="plus" />
                          <span>{t("action.add")}</span>
                        </button>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </section>

        <aside className={`pos-order-panel ${orderOpen ? "is-open" : ""}`} aria-label={t("pos.currentOrder")}>
          <div className="pos-order-head">
            <div>
              <h2>{t("pos.currentOrder")}</h2>
              <p>{orderType === "takeaway" ? t("label.takeaway") : `${t("label.dineIn")} · ${tableLabel}`}</p>
            </div>
            <div className="page-actions">
              {lastOrder ? (
                <button
                  className="icon-btn"
                  type="button"
                  aria-label={`${t("pos.printReceipt")} ${lastOrder.code}`}
                  title={`${t("pos.printReceipt")} (${lastOrder.code})`}
                  onClick={() => setReceiptOrder(lastOrder)}
                >
                  <Icon name="printer" />
                </button>
              ) : null}
              <button
                className="icon-btn"
                type="button"
                aria-label={t("pos.clear")}
                title={t("pos.clear")}
                disabled={!items.length}
                onClick={() => {
                  if (window.confirm(t("pos.clearConfirm"))) resetOrder();
                }}
              >
                <Icon name="trash" />
              </button>
              <button className="icon-btn pos-close" id="pos-close" type="button" aria-label={t("action.close")} onClick={() => setOrderOpen(false)}>
                <Icon name="x" />
              </button>
            </div>
          </div>

          <div className="pos-order-meta">
            <div className="pos-type" role="group" aria-label={t("pos.orderType")}>
              {(["dine-in", "takeaway"] as const).map((value) => (
                <button
                  type="button"
                  className={orderType === value ? "is-active" : ""}
                  key={value}
                  onClick={() => setOrderType(value)}
                >
                  {value === "dine-in" ? t("label.dineIn") : t("label.takeaway")}
                </button>
              ))}
            </div>

            <div className={`pos-customer ${orderType === "dine-in" ? "has-table" : ""}`}>
              {orderType === "dine-in" ? (
                <div className="field">
                  <label htmlFor="pos-table">{t("label.table")}</label>
                  <select className="select" id="pos-table" value={table} onChange={(event) => setTable(event.target.value)}>
                    {[1, 2, 3, 4, 5, 6, 7].map((number) => (
                      <option value={number} key={number}>
                        {t("label.table")} {String(number).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className="field">
                <label htmlFor="pos-customer">
                  {t("pos.customerName")} <span className="field-req" aria-hidden="true">*</span>
                </label>
                <input
                  ref={customerInputRef}
                  className={`input ${customerError ? "is-error" : ""}`}
                  id="pos-customer"
                  required
                  aria-invalid={customerError}
                  value={customer}
                  onChange={(event) => {
                    const next = event.target.value;
                    setCustomer(next);
                    if (customerError && next.trim()) setCustomerError(false);
                  }}
                  placeholder={t("pos.customerPlaceholder")}
                  maxLength={60}
                />
              </div>
            </div>
          </div>

          <div className="pos-order-items-scroll">
            {items.length === 0 ? (
              <div className="pos-empty">
                <Icon name="cart" />
                <p>{t("pos.emptyOrder")}</p>
              </div>
            ) : (
              <ul className="pos-order-items">
                {items.map((line) => {
                  const item = menu.find((entry) => entry.id === line.menuId);
                  if (!item) return null;
                  const options = optionLabelsFor(item, line.options).map((label) => localized(label, lang)).join(" · ");
                  return (
                    <li className="pos-order-item" key={line.lineId}>
                      <div>
                        <p className="pos-order-item-name">{localized(item.name, lang)}</p>
                        {options ? <p className="pos-order-item-meta">{options}</p> : null}
                        {line.note ? <p className="pos-order-item-meta">{t("label.notes")}: {line.note}</p> : null}
                        <p className="pos-order-item-price">{formatIDR(item.price * line.qty)}</p>
                        <button
                          className="btn btn-ghost btn-sm"
                          type="button"
                          style={{ minHeight: 24, padding: "2px 0", fontSize: "0.66rem" }}
                          onClick={() => {
                            setNoteLineId(line.lineId);
                            setNoteValue(line.note);
                          }}
                        >
                          {t("label.notes")}
                        </button>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
                        <div className="qty-stepper">
                          <button type="button" aria-label="Kurangi jumlah" onClick={() => setItems((current) => current.map((entry) => entry.lineId === line.lineId ? { ...entry, qty: Math.max(1, entry.qty - 1) } : entry))}>
                            <Icon name="minus" />
                          </button>
                          <span>{line.qty}</span>
                          <button type="button" aria-label="Tambah jumlah" onClick={() => setItems((current) => current.map((entry) => entry.lineId === line.lineId ? { ...entry, qty: entry.qty + 1 } : entry))}>
                            <Icon name="plus" />
                          </button>
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          type="button"
                          style={{ minHeight: 24, padding: "2px 0", fontSize: "0.66rem", color: "#a63c2a" }}
                          onClick={() => setItems((current) => current.filter((entry) => entry.lineId !== line.lineId))}
                        >
                          {t("action.remove")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="pos-order-summary">
            <div className="pos-totals">
              <div className="pos-total-row">
                <span>{t("label.total")}</span>
                <strong>{formatIDR(total)}</strong>
              </div>
            </div>

            <div className="pos-payment">
              <span className="field-label">{t("label.paymentMethod")}</span>
              <div className="pos-payment-options" role="group" aria-label={t("label.paymentMethod")}>
                {(["Cash", "QRIS"] as const).map((value) => (
                  <button
                    type="button"
                    className={`payment-option ${payment === value ? "is-active" : ""}`}
                    key={value}
                    onClick={() => {
                      setPayment(value);
                      if (value !== "Cash") setCashError(false);
                    }}
                  >
                    <Icon name={value === "Cash" ? "banknote" : "qr"} />
                    <span>{value === "Cash" ? t("label.cash") : t("label.qris")}</span>
                  </button>
                ))}
              </div>
              {payment === "Cash" ? (
                <div className="pos-cash-field is-visible">
                  <div className="field">
                    <label htmlFor="pos-cash-received">{t("pos.cashReceived")}</label>
                    <input
                      ref={cashInputRef}
                      className={`input ${cashError ? "is-error" : ""}`}
                      id="pos-cash-received"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-invalid={cashError}
                      value={cashReceived}
                      onChange={(event) => {
                        const next = event.target.value;
                        setCashReceived(next);
                        if (cashError && next.trim() !== "" && Number(next) >= total) {
                          setCashError(false);
                        }
                      }}
                      placeholder="0"
                    />
                  </div>
                  <div className={`pos-change-readout ${isCashShort ? "is-short" : ""}`}>
                    <span>{isCashShort ? "Kurang" : t("pos.change")}</span>
                    <strong>
                      {isCashShort
                        ? `-${formatIDR(shortAmount)}`
                        : hasCashInput
                          ? formatIDR(change)
                          : "—"}
                    </strong>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="pos-order-foot">
            <button className="btn btn-primary btn-block" type="button" disabled={!items.length || submitting} onClick={() => void submitPayment()}>
              {submitting ? "..." : t("pos.pay")}
            </button>
          </div>
        </aside>
      </div>

      <button
        className="pos-mobile-trigger"
        type="button"
        onClick={() => {
          setOrderOpen(true);
          document.body.classList.remove("sidebar-open");
        }}
      >
        <span><Icon name="cart" /><strong>{formatIDR(total)}</strong></span>
        <span>{t("pos.mobileCart")}</span>
      </button>
      <div className="pos-mobile-backdrop" onClick={() => setOrderOpen(false)} />

      {optionItem ? (
        <div className="modal is-open" role="dialog" aria-modal="true" aria-labelledby="pos-options-title">
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h2 id="pos-options-title">{t("pos.chooseOptions")}</h2>
                <p>{localized(optionItem.name, lang)} · {formatIDR(optionItem.price)}</p>
              </div>
              <button className="icon-btn" type="button" aria-label={t("action.close")} onClick={() => setOptionItem(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="modal-body">
              <div className="option-groups">
                {optionItem.options.map((group) => (
                  <div className="option-group" key={group.id}>
                    <h3>
                      {localized(group.label, lang)}
                      <span className="option-required" style={{ padding: "2px 6px", borderRadius: 999, background: "rgba(226,97,70,.09)", color: "#a63c2a", fontSize: ".57rem", fontWeight: 700 }}>{t("label.required")}</span>
                    </h3>
                    <div className="option-choice-list">
                      {group.choices.map((choice) => (
                        <label className={`option-choice ${optionSelections[group.id] === choice.id ? "is-selected" : ""}`} key={choice.id}>
                          <span>{localized(choice.label, lang)}</span>
                          <input
                            type="radio"
                            name={`pos-group-${group.id}`}
                            checked={optionSelections[group.id] === choice.id}
                            onChange={() => setOptionSelections((current) => ({ ...current, [group.id]: choice.id }))}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="field" style={{ marginTop: 18 }}>
                <label htmlFor="pos-option-note">{t("label.notes")}</label>
                <textarea
                  className="textarea"
                  id="pos-option-note"
                  value={optionNote}
                  onChange={(event) => setOptionNote(event.target.value)}
                  placeholder={t("pos.notePlaceholder")}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setOptionItem(null)}>{t("action.cancel")}</button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={!optionComplete}
                onClick={() => {
                  if (!optionComplete) return;
                  addLine(optionItem, 1, Object.values(optionSelections), optionNote.trim());
                  setOptionItem(null);
                }}
              >
                {t("pos.addToOrder")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {noteLineId ? (
        <div className="modal is-open" role="dialog" aria-modal="true" aria-labelledby="pos-note-title">
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h2 id="pos-note-title">{t("pos.noteTitle")}</h2>
                <p>{localized(menu.find((entry) => entry.id === items.find((line) => line.lineId === noteLineId)?.menuId)?.name, lang)}</p>
              </div>
              <button className="icon-btn" type="button" aria-label={t("action.close")} onClick={() => setNoteLineId(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="modal-body">
              <textarea className="textarea" value={noteValue} onChange={(event) => setNoteValue(event.target.value)} placeholder={t("pos.notePlaceholder")} />
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setNoteLineId(null)}>{t("action.cancel")}</button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  setItems((current) => current.map((line) => line.lineId === noteLineId ? { ...line, note: noteValue.trim() } : line));
                  setNoteLineId(null);
                  toast(t("pos.noteSaved"));
                }}
              >
                {t("action.save")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {qrisOrder ? (
        <div className="modal is-open" role="dialog" aria-modal="true" aria-labelledby="pos-qris-title">
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h2 id="pos-qris-title">{t("pos.qrisModalTitle")}</h2>
                <p>{t("pos.qrisModalDesc")}</p>
              </div>
              <button className="icon-btn" type="button" aria-label={t("action.close")} onClick={() => setQrisOrder(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="modal-body">
              <div className="pos-qris-box">
                <img src={qrisOrder.qrUrl || "/assets/qr/qris-demo.svg"} width={320} height={320} alt="QRIS" />
                <strong>{formatIDR(qrisOrder.total)}</strong>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setQrisOrder(null)}>{t("action.cancel")}</button>
              <button className="btn btn-primary" type="button" onClick={() => void simulateQris()}>{t("pos.simulatePaid")}</button>
            </div>
          </div>
        </div>
      ) : null}

      {successOpen && lastOrder ? (
        <div className="modal is-open" role="dialog" aria-modal="true" aria-labelledby="pos-success-title">
          <div className="modal-card">
            <div className="modal-body">
              <div className="pos-success">
                <span className="empty-icon"><Icon name="check-circle" /></span>
                <h2 id="pos-success-title">{t("pos.newOrderTitle")}</h2>
                <p>{t("pos.newOrderDesc")}</p>
                <div className="pos-success-code">
                  <span>{t("pos.orderCode")}</span>
                  <strong>{lastOrder.code}</strong>
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setSuccessOpen(false)}>{t("pos.newOrder")}</button>
              <Link className="btn btn-outline" href="/orders">{t("pos.viewOrders")}</Link>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  setSuccessOpen(false);
                  setReceiptOrder(lastOrder);
                }}
              >
                <Icon name="printer" />
                {t("pos.printReceipt")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {receiptOrder ? (
        <div className="modal is-open" role="dialog" aria-modal="true" aria-labelledby="pos-receipt-title">
          <div className="modal-card modal-card-wide">
            <div className="modal-head">
              <div>
                <h2 id="pos-receipt-title">{t("orders.printTitle")}</h2>
                <p>{receiptOrder.code} · {receiptTypeLabel(receiptOrder)} · {receiptWidth} mm</p>
              </div>
              <button className="icon-btn" type="button" aria-label={t("action.close")} onClick={() => setReceiptOrder(null)}>
                <Icon name="x" />
              </button>
            </div>
            <div className="modal-body">
              <p className="field-hint">{t("orders.printHint")}</p>
              <div className="print-area" style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 14 }}>
                <div className="receipt-paper" data-width={receiptWidth}>
                  <h4>Kantin Mini</h4>
                  <p className="receipt-sub">{t("receipt.kitchen")}</p>
                  <hr />
                  <div className="receipt-line"><span>{t("orders.openCode")}</span><span>{receiptOrder.code}</span></div>
                  <div className="receipt-line"><span>{t("label.type")}</span><span>{receiptTypeLabel(receiptOrder)}</span></div>
                  <div className="receipt-line"><span>{t("label.customer")}</span><span>{receiptOrder.customer}</span></div>
                  <div className="receipt-line"><span>{t("label.time")}</span><span>{formatTime(receiptOrder.createdAt, lang)}</span></div>
                  <hr />
                  {receiptItemRows(receiptOrder, false)}
                  <hr />
                  <p className="receipt-center">{t("receipt.kitchen")}</p>
                </div>
                <div className="receipt-paper" data-width={receiptWidth}>
                  <h4>Kantin Mini</h4>
                  <p className="receipt-sub">Gang Melong Kaler I No. 1</p>
                  <p className="receipt-sub">{t("receipt.customer")}</p>
                  <hr />
                  <div className="receipt-line"><span>{t("orders.openCode")}</span><span>{receiptOrder.code}</span></div>
                  <div className="receipt-line"><span>{t("label.type")}</span><span>{receiptTypeLabel(receiptOrder)}</span></div>
                  <div className="receipt-line"><span>{t("label.customer")}</span><span>{receiptOrder.customer}</span></div>
                  <div className="receipt-line"><span>{t("label.time")}</span><span>{formatTime(receiptOrder.createdAt, lang)}</span></div>
                  <hr />
                  {receiptItemRows(receiptOrder, true)}
                  <hr />
                  <div className="receipt-total-line"><span>{t("label.total")}</span><span>{formatIDR(receiptOrder.total)}</span></div>
                  <div className="receipt-line"><span>{receiptOrder.payment}</span><span>{receiptStatus(receiptOrder)}</span></div>
                  <hr />
                  <p className="receipt-thanks">{t("receipt.thankYou")}</p>
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setReceiptOrder(null)}>{t("action.close")}</button>
              <button className="btn btn-primary" type="button" onClick={() => window.print()}>
                <Icon name="printer" />
                {t("action.print")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
