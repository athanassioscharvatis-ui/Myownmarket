import type { User } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import {
  buildRandomShoppingList,
  CENT_DENOMINATIONS,
  DENOMINATIONS,
  formatEuro,
  formatEuroNumericText,
  fromCents,
  getDenominationSpeechLabel,
  parseEuroInput,
  PRODUCT_CATEGORIES,
  sumMoneyCounts,
  toCents,
} from '../data/products';
import {
  canEditSharedProduct,
  PRODUCT_CONSTRAINTS,
  type CreateSharedProductInput,
} from '../firebase';
import type {
  BudgetMode,
  CashierAllowedCents,
  CashierFirstOfferMode,
  CentDenomination,
  Denomination,
  Product,
  ProductCategoryId,
  WalletCounts,
  WalletOverpayMode,
} from '../types/supermarket';
import type { GreekVoiceStatus } from '../utils/greekSpeech';
import { findProductPhotosForTitle, pickProductTint } from '../utils/productImageSearch';
import { EuroVisual } from './EuroVisual';
import { ProductIllustration } from './ProductIllustration';
import { TeacherGuideContent } from './TeacherGuideContent';
import walletImg from '../assets/images/real_leather_wallet_1796287542052.jpg';

interface DecimalEuroInputProps {
  id?: string;
  value: number;
  min: number;
  ariaLabel: string;
  className: string;
  onCommit: (nextValue: number) => void;
}

function DecimalEuroInput({
  id,
  value,
  min,
  ariaLabel,
  className,
  onCommit,
}: DecimalEuroInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => formatEuroNumericText(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatEuroNumericText(value));
    }
  }, [value, focused]);

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      value={draft}
      aria-label={ariaLabel}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^[0-9.,]*$/.test(raw)) return;
        setDraft(raw);
        const parsed = parseEuroInput(raw);
        if (parsed !== null && parsed >= min && toCents(parsed) % 10 === 0) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseEuroInput(draft);
        const minCents = toCents(min);
        if (parsed !== null && toCents(parsed) >= minCents) {
          const snappedCents = Math.max(
            minCents,
            Math.round(toCents(parsed) / 10) * 10
          );
          const snapped = fromCents(snappedCents);
          onCommit(snapped);
          setDraft(formatEuroNumericText(snapped));
        } else {
          setDraft(formatEuroNumericText(value));
        }
      }}
      className={className}
    />
  );
}

interface AccessibilityPanelProps {
  speechSupported: boolean;
  voiceStatus?: GreekVoiceStatus;
  speechFailed?: boolean;
  speaking: boolean;
  onToggleSpeak: () => void;
  autoReadEnabled: boolean;
  onToggleAutoRead: (enabled: boolean) => void;
  walletOverpayMode: WalletOverpayMode;
  onWalletOverpayModeChange: (mode: WalletOverpayMode) => void;
  cashierFirstOfferMode: CashierFirstOfferMode;
  onCashierFirstOfferModeChange: (mode: CashierFirstOfferMode) => void;
  cashierAllowedCents: CashierAllowedCents;
  onToggleCashierAllowedCent: (denom: CentDenomination) => void;
  customWallet: WalletCounts;
  onCustomWalletChange: (wallet: WalletCounts) => void;
  budgetMode: BudgetMode;
  onBudgetModeChange: (mode: BudgetMode) => void;
  activeBudget: number | null;
  shoppingListEnabled: boolean;
  onToggleShoppingList: (enabled: boolean) => void;
  shoppingList: Record<string, number>;
  onShoppingListChange: (list: Record<string, number>) => void;
  visibleProducts: Product[];
  products: Product[];
  enabledProductIds: Set<string>;
  onToggleProductEnabled: (id: string) => void;
  onProductPriceChange: (id: string, price: number) => void;
  caregiverNotice: string;
  showWalletTotal: boolean;
  onToggleShowWalletTotal: (show: boolean) => void;
  onResetSettings: () => void;
  showBrandHeader?: boolean;
  onRestartClick?: () => void;
  authUser?: User | null;
  authBusy?: boolean;
  onSignInTeacher?: () => Promise<void>;
  onSignOutTeacher?: () => Promise<void>;
  onCreateSharedProduct?: (input: CreateSharedProductInput) => Promise<Product>;
  onDeleteSharedProduct?: (id: string) => Promise<void>;
}

export function AccessibilityPanel({
  speechSupported,
  voiceStatus = 'ready',
  speechFailed = false,
  speaking,
  onToggleSpeak,
  autoReadEnabled,
  onToggleAutoRead,
  walletOverpayMode,
  onWalletOverpayModeChange,
  cashierFirstOfferMode,
  onCashierFirstOfferModeChange,
  cashierAllowedCents,
  onToggleCashierAllowedCent,
  customWallet,
  onCustomWalletChange,
  budgetMode,
  onBudgetModeChange,
  activeBudget,
  shoppingListEnabled,
  onToggleShoppingList,
  shoppingList,
  onShoppingListChange,
  visibleProducts,
  products,
  enabledProductIds,
  onToggleProductEnabled,
  onProductPriceChange,
  caregiverNotice,
  showWalletTotal,
  onToggleShowWalletTotal,
  onResetSettings,
  showBrandHeader = false,
  onRestartClick,
  authUser = null,
  authBusy = false,
  onSignInTeacher,
  onSignOutTeacher,
  onCreateSharedProduct,
  onDeleteSharedProduct,
}: AccessibilityPanelProps) {
  const [caregiverOpen, setCaregiverOpen] = useState(false);
  const [teacherModalTab, setTeacherModalTab] = useState<'settings' | 'guide'>('settings');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalBodyRef = useRef<HTMLDivElement>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState(1);
  const [newCategory, setNewCategory] = useState<ProductCategoryId>('other');
  const [photoCandidates, setPhotoCandidates] = useState<string[]>([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [photoCleared, setPhotoCleared] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoStatus, setPhotoStatus] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<{ message: string; good: boolean } | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openListCategory, setOpenListCategory] = useState<ProductCategoryId | null>(null);
  const [openStoreCategory, setOpenStoreCategory] = useState<ProductCategoryId | null>(null);
  const searchSeqRef = useRef(0);

  const runPhotoSearch = async (titleToSearch: string) => {
    const trimmed = titleToSearch.trim();
    const seq = ++searchSeqRef.current;
    if (trimmed.length < 2) {
      setPhotoCandidates([]);
      setPhotoIndex(0);
      setPhotoLoading(false);
      setPhotoStatus('');
      return;
    }

    setPhotoLoading(true);
    setPhotoStatus('Αναζήτηση αληθινής εικόνας...');
    const urls = await findProductPhotosForTitle(trimmed);
    if (searchSeqRef.current !== seq) return;

    setPhotoLoading(false);
    setPhotoCandidates(urls);
    setPhotoIndex(0);
    setPhotoCleared(false);
    setPhotoStatus(
      urls.length > 0
        ? `Βρέθηκαν ${urls.length} εικόνες`
        : 'Δεν βρέθηκε αυτόματη φωτογραφία — μπορείτε να βάλετε URL ή να μείνει το εικονίδιο.'
    );
  };

  useEffect(() => {
    const trimmed = newTitle.trim();
    if (!authUser || trimmed.length < 2) {
      searchSeqRef.current += 1;
      setPhotoCandidates([]);
      setPhotoIndex(0);
      setPhotoLoading(false);
      setPhotoStatus('');
      return;
    }

    const timer = window.setTimeout(() => {
      void runPhotoSearch(trimmed);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [newTitle, authUser]);

  const previewTint = pickProductTint(newTitle.trim() || 'product');
  const activePreviewImage = photoCleared
    ? ''
    : manualImageUrl.trim() !== ''
      ? manualImageUrl.trim()
      : photoCandidates[photoIndex] || '';

  const handleCyclePhoto = () => {
    if (photoCandidates.length <= 1) return;
    setPhotoCleared(false);
    setManualImageUrl('');
    setPhotoIndex((prev) => (prev + 1) % photoCandidates.length);
  };

  const handleSubmitNewProduct = async () => {
    if (!onCreateSharedProduct) return;
    const trimmed = newTitle.trim();
    if (trimmed.length < PRODUCT_CONSTRAINTS.nameMinLength) {
      setCreateFeedback({ message: 'Γράψτε έναν τίτλο προϊόντος.', good: false });
      return;
    }

    if (
      activePreviewImage &&
      (!PRODUCT_CONSTRAINTS.httpsUrlPattern.test(activePreviewImage) ||
        activePreviewImage.length > PRODUCT_CONSTRAINTS.imageMaxLength)
    ) {
      setCreateFeedback({
        message: 'Το URL της εικόνας πρέπει να ξεκινά με https://.',
        good: false,
      });
      return;
    }

    setCreateBusy(true);
    setCreateFeedback(null);
    try {
      const created = await onCreateSharedProduct({
        name: trimmed,
        price: newPrice,
        image: activePreviewImage,
        tint: previewTint.tint,
        borderTint: previewTint.borderTint,
        category: newCategory,
      });
      setNewTitle('');
      setNewPrice(1);
      setNewCategory('other');
      setPhotoCandidates([]);
      setPhotoIndex(0);
      setManualImageUrl('');
      setPhotoCleared(false);
      setPhotoStatus('');
      setCreateFeedback({
        message: `Το προϊόν «${created.name}» προστέθηκε!`,
        good: true,
      });
      setOpenStoreCategory(created.category ?? newCategory);
    } catch (error) {
      setCreateFeedback({
        message:
          error instanceof Error
            ? error.message
            : 'Δεν ήταν δυνατή η αποθήκευση του προϊόντος.',
        good: false,
      });
    } finally {
      setCreateBusy(false);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (caregiverOpen && !dialog.open) {
      setOpenListCategory(null);
      setOpenStoreCategory(null);
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    } else if (!caregiverOpen && dialog.open) {
      dialog.close();
    }
  }, [caregiverOpen]);

  const customWalletTotal = sumMoneyCounts(customWallet);

  const handleAdjustCustomWallet = (denom: Denomination, delta: number) => {
    const current = customWallet[denom] || 0;
    const next = Math.max(0, Math.min(20, current + delta));
    onCustomWalletChange({ ...customWallet, [denom]: next });
  };

  const handleAdjustShoppingItem = (productId: string, delta: number) => {
    const current = shoppingList[productId] || 0;
    const next = Math.max(0, Math.min(5, current + delta));
    const copy = { ...shoppingList };
    if (next <= 0) delete copy[productId];
    else copy[productId] = next;
    onShoppingListChange(copy);
  };

  const shoppingListCost = fromCents(
    visibleProducts.reduce(
      (sum, p) => sum + (shoppingList[p.id] || 0) * toCents(p.price),
      0
    )
  );
  const shoppingListCount = visibleProducts.reduce(
    (sum, p) => sum + (shoppingList[p.id] || 0),
    0
  );

  return (
    <section
      className="surface-shadow rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[0_10px_28px_rgba(29,41,64,0.06)] md:p-3.5"
      aria-label="Ρυθμίσεις εκπαιδευτικού και εκφώνηση"
    >
      {showBrandHeader && (
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
          <span className="text-[0.98rem] font-black text-[var(--ink)]">
            🛒 Το σουπερμάρκετ
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleSpeak}
          disabled={!speechSupported}
          aria-label="Άκουσε τις οδηγίες. Η εκφώνηση ξεκινά μόνο όταν πατήσεις το κουμπί."
          className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-[0.88rem] font-black transition disabled:cursor-not-allowed disabled:opacity-50 ${
            speaking
              ? 'border-[var(--brand)] bg-[var(--brand)] text-white shadow-[0_4px_12px_rgba(66,99,235,0.22)]'
              : 'border-[var(--line)] bg-[#f4f6fc] text-[var(--ink)] hover:bg-[#e8ecf7]'
          }`}
        >
          <span>{speaking ? '■ Σταμάτησε' : '🔊 Άκουσε τις οδηγίες'}</span>
        </button>

        {(speechFailed || voiceStatus === 'missing' || voiceStatus === 'unsupported') && (
          <button
            type="button"
            onClick={() => {
              setTeacherModalTab('guide');
              setCaregiverOpen(true);
              window.requestAnimationFrame(() => {
                window.setTimeout(() => {
                  const audioHelp = modalBodyRef.current?.querySelector('#teacher-audio-help');
                  audioHelp?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 40);
              });
            }}
            className="w-full rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] px-2.5 py-1.5 text-left text-[0.76rem] font-extrabold leading-snug text-[var(--warn-text)] transition hover:bg-[#ffedd5]"
          >
            ⚠️ Δεν ακούγονται τα ελληνικά; Δείτε πώς να τα ενεργοποιήσετε →
          </button>
        )}

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={caregiverOpen && teacherModalTab === 'settings'}
          onClick={() => {
            setTeacherModalTab('settings');
            setCaregiverOpen(true);
          }}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--brand)]/25 bg-[var(--brand-soft)]/70 px-3.5 py-2 text-left text-[0.88rem] font-black text-[var(--brand-dark)] transition hover:bg-[var(--brand-soft)]"
        >
          <span>⚙️ Ρυθμίσεις εκπαιδευτικού</span>
          <span aria-hidden="true" className="text-[0.85rem]">
            ↗
          </span>
        </button>

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={caregiverOpen && teacherModalTab === 'guide'}
          onClick={() => {
            setTeacherModalTab('guide');
            setCaregiverOpen(true);
          }}
          className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-white px-3.5 py-1.5 text-left text-[0.84rem] font-black text-[var(--ink)] transition hover:border-[var(--brand)]/35 hover:bg-[#f4f7ff]"
        >
          <span>📘 Οδηγίες εκπαιδευτικού</span>
          <span aria-hidden="true" className="text-[0.82rem] text-[var(--muted)]">
            ↗
          </span>
        </button>

        {onRestartClick && (
          <button
            type="button"
            onClick={onRestartClick}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--line)] bg-[#f4f6fc] px-3 py-1.5 text-[0.86rem] font-black text-[var(--ink)] transition hover:bg-[#e8ecf7]"
          >
            ↻ Νέα αγορά
          </button>
        )}
      </div>

      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setCaregiverOpen(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            setCaregiverOpen(false);
          }
        }}
        aria-labelledby="caregiverSettingsTitle"
        className="m-auto max-h-[88vh] w-[min(940px,calc(100%-24px))] overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-[0_24px_70px_rgba(15,23,42,0.25)] backdrop:bg-slate-900/50 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex max-h-[88vh] flex-col">
          {/* Modal Header */}
          <div className="border-b border-[var(--line)] bg-[#f8faff] px-5 py-4 sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="caregiverSettingsTitle"
                  className="m-0 text-[1.22rem] font-black text-[var(--ink)]"
                >
                  {teacherModalTab === 'guide'
                    ? '📘 Οδηγίες χρήσης εκπαιδευτικού'
                    : '⚙️ Ρυθμίσεις εκπαιδευτικού'}
                </h2>
                <p className="mt-0.5 mb-0 text-[0.85rem] font-semibold text-[var(--muted)]">
                  {teacherModalTab === 'guide'
                    ? 'Οδηγός λειτουργίας της δραστηριότητας και των επιλογών παραμετροποίησης.'
                    : 'Προσαρμόστε το πορτοφόλι, τον προϋπολογισμό, τη λίστα αγορών και τα προϊόντα.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCaregiverOpen(false)}
                aria-label="Κλείσιμο παραθύρου εκπαιδευτικού"
                className="min-h-[42px] shrink-0 rounded-xl border border-[var(--line)] bg-white px-3.5 py-1.5 text-[0.9rem] font-black text-[var(--ink)] transition hover:bg-[#eef1f8]"
              >
                ✕ Κλείσιμο
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Καρτέλες εκπαιδευτικού"
              className="mt-3 inline-flex rounded-xl border border-[var(--line)] bg-white p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={teacherModalTab === 'settings'}
                onClick={() => {
                  setTeacherModalTab('settings');
                  modalBodyRef.current?.scrollTo({ top: 0 });
                }}
                className={`min-h-[36px] rounded-lg px-3.5 py-1 text-[0.85rem] font-black transition ${
                  teacherModalTab === 'settings'
                    ? 'bg-[var(--brand)] text-white shadow-sm'
                    : 'text-[var(--muted)] hover:bg-[#f4f6fc] hover:text-[var(--ink)]'
                }`}
              >
                ⚙️ Ρυθμίσεις
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={teacherModalTab === 'guide'}
                onClick={() => {
                  setTeacherModalTab('guide');
                  modalBodyRef.current?.scrollTo({ top: 0 });
                }}
                className={`min-h-[36px] rounded-lg px-3.5 py-1 text-[0.85rem] font-black transition ${
                  teacherModalTab === 'guide'
                    ? 'bg-[var(--brand)] text-white shadow-sm'
                    : 'text-[var(--muted)] hover:bg-[#f4f6fc] hover:text-[var(--ink)]'
                }`}
              >
                📘 Οδηγίες χρήσης
              </button>
            </div>
          </div>

          {/* Modal Scrollable Body */}
          <div ref={modalBodyRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {teacherModalTab === 'guide' ? (
              <TeacherGuideContent
                voiceStatus={voiceStatus}
                speechFailed={speechFailed}
                onSwitchToSettings={() => {
                  setTeacherModalTab('settings');
                  modalBodyRef.current?.scrollTo({ top: 0 });
                }}
              />
            ) : (
              <>
            {/* 1. Wallet & Change Rules */}
            <div className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 flex items-center gap-2.5 text-[0.98rem] font-black text-[var(--ink)]">
                  <span className="flex h-[32px] w-[42px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--line)] bg-white p-0.5">
                    <img
                      src={walletImg}
                      alt=""
                      aria-hidden="true"
                      className="h-full w-full object-contain mix-blend-multiply"
                      draggable={false}
                    />
                  </span>
                  <span>Πορτοφόλι μαθητή</span>
                </h3>
                <span className="rounded-lg bg-[var(--brand-soft)] px-3 py-1 text-[0.9rem] font-black tabular-nums text-[var(--brand-dark)]">
                  Σύνολο: {formatEuro(customWalletTotal)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                {DENOMINATIONS.map((denom) => {
                  const count = customWallet[denom] || 0;
                  const isCent = denom < 1;
                  const speechLabel = getDenominationSpeechLabel(denom);
                  return (
                    <div
                      key={denom}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border bg-white p-2.5 ${
                        isCent && count > 0 ? 'border-[#eab308] bg-[#fefce8]/50' : 'border-[var(--line)]'
                      }`}
                    >
                      <EuroVisual value={denom} size="compact" />
                      <span className="text-[1rem] font-black tabular-nums text-[var(--brand-dark)]">
                        {formatEuro(denom)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={count === 0}
                          aria-label={`Μείωση ${speechLabel} στο πορτοφόλι`}
                          onClick={() => handleAdjustCustomWallet(denom, -1)}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-[#cbd5e1] bg-[#f2f4ff] font-black text-[var(--brand-dark)] transition hover:bg-[#e1e6ff] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          −
                        </button>
                        <span className="min-w-[22px] text-center text-[0.95rem] font-black tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          aria-label={`Αύξηση ${speechLabel} στο πορτοφόλι`}
                          onClick={() => handleAdjustCustomWallet(denom, 1)}
                          className="min-h-[36px] min-w-[36px] rounded-lg border border-[#cbd5e1] bg-[#f2f4ff] font-black text-[var(--brand-dark)] transition hover:bg-[#e1e6ff]"
                        >
                          ＋
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3.5 rounded-xl border border-[var(--line)] bg-white p-3">
                <button
                  type="button"
                  aria-pressed={showWalletTotal}
                  onClick={() => onToggleShowWalletTotal(!showWalletTotal)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[0.88rem] font-extrabold transition ${
                    showWalletTotal
                      ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)] shadow-[inset_0_0_0_1px_var(--brand)]'
                      : 'border-[var(--line)] bg-[#f8f9fd] text-[var(--ink)] hover:bg-[#eef1f8]'
                  }`}
                >
                  <span>Εμφάνιση συνόλου στο πορτοφόλι του μαθητή</span>
                  <span className="shrink-0 text-[0.82rem] font-black">
                    {showWalletTotal ? '✓ Ναι' : 'Όχι (μετράει μόνος)'}
                  </span>
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-2">
                <label
                  htmlFor="walletOverpayMode"
                  className="grid gap-1 text-[0.86rem] font-extrabold text-[var(--ink)]"
                >
                  Αν ο μαθητής δώσει παραπάνω χρήματα
                  <select
                    id="walletOverpayMode"
                    value={walletOverpayMode}
                    onChange={(e) => onWalletOverpayModeChange(e.target.value as WalletOverpayMode)}
                    className="min-h-[44px] rounded-[10px] border border-[#c8d0e0] bg-white px-3 py-1.5 text-[0.95rem] font-bold text-[var(--ink)]"
                  >
                    <option value="correct">Να τον διορθώνει (να διαλέγει το μικρότερο ποσό)</option>
                    <option value="accept">Να το δέχεται (να παίρνει περισσότερα ρέστα)</option>
                  </select>
                </label>

                <label
                  htmlFor="cashierFirstOfferMode"
                  className="grid gap-1 text-[0.86rem] font-extrabold text-[var(--ink)]"
                >
                  Ρέστα ταμία την 1η φορά (Βήμα 5)
                  <select
                    id="cashierFirstOfferMode"
                    value={cashierFirstOfferMode}
                    onChange={(e) =>
                      onCashierFirstOfferModeChange(e.target.value as CashierFirstOfferMode)
                    }
                    className="min-h-[44px] rounded-[10px] border border-[#c8d0e0] bg-white px-3 py-1.5 text-[0.95rem] font-bold text-[var(--ink)]"
                  >
                    <option value="random">Τυχαία (σωστά ή λάθος ρέστα)</option>
                    <option value="exact">Ναι — να δώσει σωστά ρέστα</option>
                    <option value="wrong">Όχι — να δώσει λάθος ρέστα</option>
                  </select>
                </label>
              </div>

              <div className="mt-3.5 rounded-xl border border-[var(--line)] bg-white p-3">
                <p className="mb-2 text-[0.86rem] font-extrabold text-[var(--ink)]">
                  🪙 Κέρματα λεπτών στα ρέστα του ταμία &amp; στα παραδείγματα (Βήμα 5)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {CENT_DENOMINATIONS.map((cent) => {
                    const checked = cashierAllowedCents[cent];
                    return (
                      <button
                        key={cent}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => onToggleCashierAllowedCent(cent)}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[0.88rem] font-extrabold transition ${
                          checked
                            ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)] shadow-[inset_0_0_0_1px_var(--brand)]'
                            : 'border-[var(--line)] bg-[#f8f9fd] text-[var(--ink)] hover:bg-[#eef1f8]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-[54px] shrink-0">
                            <EuroVisual value={cent} size="compact" />
                          </div>
                          <span>{formatEuro(cent)}</span>
                        </div>
                        <span className="shrink-0 text-[0.8rem] font-black">
                          {checked ? '✓ Ναι' : 'Όχι'}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 mb-0 text-[0.8rem] font-semibold text-[var(--muted)]">
                  Ο ταμίας θα χρησιμοποιεί μόνο όσα κέρματα λεπτών επιλέξεις εδώ στα ρέστα και στα «Άλλο παράδειγμα ταμία».
                </p>
              </div>

              {customWalletTotal === 0 && (
                <p className="mt-2.5 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2 text-[0.86rem] font-extrabold text-[var(--warn-text)]">
                  Πρόσθεσε τουλάχιστον ένα νόμισμα ή χαρτονόμισμα στο πορτοφόλι.
                </p>
              )}
            </div>

            {/* 3. Budget Limit */}
            <div className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label
                  htmlFor="budgetMode"
                  className="grid gap-1 text-[0.86rem] font-extrabold text-[var(--ink)]"
                >
                  💰 Όριο προϋπολογισμού (Βήμα 1)
                  <select
                    id="budgetMode"
                    value={budgetMode}
                    onChange={(e) => onBudgetModeChange(e.target.value as BudgetMode)}
                    className="min-h-[44px] rounded-[10px] border border-[#c8d0e0] bg-white px-3 py-1.5 text-[0.95rem] font-bold text-[var(--ink)]"
                  >
                    <option value="none">Χωρίς όριο προϋπολογισμού</option>
                    <option value="wallet">
                      Όσο έχει το πορτοφόλι ({formatEuro(customWalletTotal)})
                    </option>
                  </select>
                </label>
              </div>

              {budgetMode !== 'none' && (
                <p className="mt-2.5 mb-0 text-[0.86rem] font-semibold text-[var(--muted)]">
                  Ο μαθητής βλέπει το όριο ({formatEuro(activeBudget ?? 0)}) στο καλάθι του και δεν μπορεί να προχωρήσει στο ταμείο αν το ξεπεράσει.
                </p>
              )}
            </div>

            {/* 3b. Automatic Speech Reading */}
            <div className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
              <button
                type="button"
                aria-pressed={autoReadEnabled}
                onClick={() => onToggleAutoRead(!autoReadEnabled)}
                className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[0.9rem] font-extrabold transition ${
                  autoReadEnabled
                    ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)] shadow-[inset_0_0_0_1px_var(--brand)]'
                    : 'border-[var(--line)] bg-white text-[var(--ink)] hover:bg-[#eef1f8]'
                }`}
              >
                <span>🔊 Αυτόματη ανάγνωση βημάτων, μηνυμάτων &amp; υποδείξεων</span>
                <span className="shrink-0 text-[0.84rem] font-black">
                  {autoReadEnabled ? '✓ Ναι (ενεργή)' : 'Όχι (χειροκίνητα)'}
                </span>
              </button>
              <p className="mt-2 mb-0 text-[0.82rem] font-semibold text-[var(--muted)]">
                Όταν είναι ενεργή, η εφαρμογή διαβάζει αυτόματα τις οδηγίες κάθε βήματος, τα μηνύματα ελέγχου και τις υποδείξεις. Ο μαθητής μπορεί να πατήσει «■ Σταμάτησε» ή «🔊 Άκουσε τις οδηγίες» ανά πάσα στιγμή.
              </p>
            </div>

            {/* 4. Shopping List Mission */}
            <div className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-[0.94rem] font-black text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={shoppingListEnabled}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      onToggleShoppingList(checked);
                      if (checked && shoppingListCount === 0) {
                        onShoppingListChange(
                          buildRandomShoppingList(visibleProducts, activeBudget)
                        );
                      }
                    }}
                    className="h-5 w-5 accent-[var(--brand)]"
                  />
                  📝 Λίστα αγορών (αποστολή για τον μαθητή)
                </label>

                {shoppingListEnabled && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onShoppingListChange(
                          buildRandomShoppingList(visibleProducts, activeBudget)
                        )
                      }
                      className="min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-3 py-1 text-[0.84rem] font-extrabold text-[var(--brand-dark)] transition hover:bg-[var(--brand-soft)]"
                    >
                      🎲 Τυχαία λίστα
                    </button>
                    <button
                      type="button"
                      onClick={() => onShoppingListChange({})}
                      className="min-h-[38px] rounded-lg border border-[var(--line)] bg-white px-3 py-1 text-[0.84rem] font-extrabold text-[var(--muted)] transition hover:bg-[#f1f3f8]"
                    >
                      ✕ Καθαρισμός
                    </button>
                    <span className="rounded-lg bg-[var(--brand-soft)] px-2.5 py-1 text-[0.86rem] font-black tabular-nums text-[var(--brand-dark)]">
                      Κόστος λίστας: {formatEuro(shoppingListCost)}
                    </span>
                  </div>
                )}
              </div>

              {shoppingListEnabled && (
                <>
                  {activeBudget !== null && toCents(shoppingListCost) > toCents(activeBudget) && (
                    <p className="mt-2.5 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2 text-[0.86rem] font-extrabold text-[var(--warn-text)]">
                      Προσοχή: Το κόστος της λίστας ({formatEuro(shoppingListCost)}) ξεπερνά τον προϋπολογισμό ({formatEuro(activeBudget)}).
                    </p>
                  )}

                  {shoppingListCount === 0 && (
                    <p className="mt-2.5 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2 text-[0.86rem] font-extrabold text-[var(--warn-text)]">
                      Διάλεξε προϊόντα για τη λίστα ή πάτησε «Τυχαία λίστα».
                    </p>
                  )}

                  <div className="mt-3 space-y-2">
                    {PRODUCT_CATEGORIES.map((category) => {
                      const catProducts = visibleProducts.filter(
                        (p) => (p.category || 'other') === category.id
                      );
                      if (catProducts.length === 0) return null;
                      const isOpen = openListCategory === category.id;
                      const selectedUnits = catProducts.reduce(
                        (sum, p) => sum + (shoppingList[p.id] || 0),
                        0
                      );
                      const panelId = `list-category-panel-${category.id}`;

                      return (
                        <div
                          key={category.id}
                          className={`overflow-hidden rounded-xl border transition ${
                            isOpen
                              ? 'border-[var(--brand)] bg-white shadow-[0_4px_12px_rgba(38,49,88,0.06)]'
                              : 'border-[var(--line)] bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() =>
                              setOpenListCategory((prev) =>
                                prev === category.id ? null : category.id
                              )
                            }
                            className={`flex min-h-[46px] w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left transition ${
                              isOpen
                                ? 'bg-[var(--brand-soft)] text-[var(--brand-dark)]'
                                : 'bg-white text-[var(--ink)] hover:bg-[#f4f6fc]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2 text-[0.88rem] font-black">
                              <span
                                aria-hidden="true"
                                className="w-3.5 shrink-0 text-[0.8rem] text-[var(--brand-dark)]"
                              >
                                {isOpen ? '▾' : '▸'}
                              </span>
                              <span aria-hidden="true">{category.icon}</span>
                              <span className="truncate">{category.label}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5 text-[0.76rem] font-extrabold tabular-nums">
                              {selectedUnits > 0 && (
                                <span className="rounded-md bg-[var(--brand)] px-2 py-0.5 text-white">
                                  {selectedUnits} στη λίστα
                                </span>
                              )}
                              <span className="rounded-md bg-[#f1f4fb] px-2 py-0.5 text-[var(--muted)]">
                                {catProducts.length}
                              </span>
                            </span>
                          </button>

                          {isOpen && (
                            <div
                              id={panelId}
                              className="grid grid-cols-1 gap-2 border-t border-[var(--line)] bg-[#f9faff] p-2.5 sm:grid-cols-2 md:grid-cols-3"
                            >
                              {catProducts.map((product) => {
                                const qty = shoppingList[product.id] || 0;
                                return (
                                  <div
                                    key={product.id}
                                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                                      qty > 0
                                        ? 'border-[var(--brand)] bg-white'
                                        : 'border-[var(--line)] bg-white/80'
                                    }`}
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <ProductIllustration
                                        id={product.id}
                                        name={product.name}
                                        image={product.image}
                                        size="thumb"
                                        tint={product.tint}
                                        borderTint={product.borderTint}
                                      />
                                      <div className="min-w-0">
                                        <div className="truncate text-[0.88rem] font-bold text-[var(--ink)]">
                                          {product.name}
                                        </div>
                                        <div className="text-[0.78rem] font-extrabold tabular-nums text-[var(--brand-dark)]">
                                          {formatEuro(product.price)}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={qty === 0}
                                        aria-label={`Μείωση ${product.name} στη λίστα`}
                                        onClick={() => handleAdjustShoppingItem(product.id, -1)}
                                        className="min-h-[34px] min-w-[34px] rounded-lg border border-[#cbd5e1] bg-[#f2f4ff] font-black text-[var(--brand-dark)] transition hover:bg-[#e1e6ff] disabled:cursor-not-allowed disabled:opacity-45"
                                      >
                                        −
                                      </button>
                                      <span className="min-w-[18px] text-center text-[0.9rem] font-black tabular-nums">
                                        {qty}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label={`Αύξηση ${product.name} στη λίστα`}
                                        onClick={() => handleAdjustShoppingItem(product.id, 1)}
                                        className="min-h-[34px] min-w-[34px] rounded-lg border border-[#cbd5e1] bg-[#f2f4ff] font-black text-[var(--brand-dark)] transition hover:bg-[#e1e6ff]"
                                      >
                                        ＋
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* 5. Products & Prices + Shared Product Creator */}
            <div className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2.5">
                <div>
                  <h3 className="m-0 text-[0.98rem] font-black text-[var(--ink)]">
                    🛒 Προϊόντα & Τιμές καταστήματος
                  </h3>
                  <p className="mt-0.5 mb-0 text-[0.82rem] font-semibold text-[var(--muted)]">
                    Οι τιμές δέχονται δεκαδικά ανά 0,10 € (π.χ. 1,50 ή 2,30).
                  </p>
                </div>

                {authUser && onSignOutTeacher && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#c7d2fe] bg-white px-2.5 py-1.5">
                    <span className="text-[0.78rem] font-extrabold text-[var(--success)]">
                      ✓ {authUser.displayName || authUser.email}
                    </span>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void onSignOutTeacher()}
                      className="min-h-[30px] rounded-lg border border-[var(--line)] bg-[#f4f6fc] px-2 py-0.5 text-[0.76rem] font-black text-[var(--ink)] transition hover:bg-[#e8ecf7] disabled:opacity-50"
                    >
                      Αποσύνδεση
                    </button>
                  </div>
                )}
              </div>

              {/* Create New Shared Product Card */}
              <div className="mb-4 rounded-xl border border-[#c9d3f8] bg-white p-3.5">
                {!authUser ? (
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="m-0 text-[0.9rem] font-black text-[var(--ink)]">
                        ➕ Δημιουργία προϊόντος
                      </p>
                      <p className="mt-0.5 mb-0 text-[0.8rem] font-semibold text-[var(--muted)]">
                        Συνδεθείτε με Google για να προσθέτετε προϊόντα.
                      </p>
                    </div>
                    {onSignInTeacher && (
                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void onSignInTeacher()}
                        className="min-h-[42px] shrink-0 rounded-xl bg-[var(--brand)] px-4 py-2 text-[0.86rem] font-black text-white shadow-[0_6px_14px_rgba(66,99,235,0.2)] transition hover:bg-[var(--brand-dark)] disabled:opacity-50"
                      >
                        {authBusy ? 'Σύνδεση...' : 'Σύνδεση εκπαιδευτικού (Google)'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="mb-2.5 text-[0.92rem] font-black text-[var(--brand-dark)]">
                      ➕ Δημιουργία προϊόντος
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[108px_minmax(0,1fr)] sm:items-start">
                      {/* Live Photo Preview */}
                      <div className="flex flex-col items-center gap-1.5">
                        <ProductIllustration
                          id="preview_custom"
                          name={newTitle.trim() || 'Νέο προϊόν'}
                          image={activePreviewImage}
                          size="card"
                          tint={previewTint.tint}
                          borderTint={previewTint.borderTint}
                        />
                        {photoCandidates.length > 1 && !manualImageUrl.trim() && (
                          <button
                            type="button"
                            onClick={handleCyclePhoto}
                            className="min-h-[32px] w-full rounded-lg border border-[var(--line)] bg-[#f4f6fc] px-2 py-1 text-[0.76rem] font-black text-[var(--brand-dark)] transition hover:bg-[#e5eaf9]"
                          >
                            🔄 Άλλη ({photoIndex + 1}/{photoCandidates.length})
                          </button>
                        )}
                      </div>

                      {/* Title, Price, Image Controls */}
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_180px_96px]">
                          <label className="grid gap-1 text-[0.8rem] font-extrabold text-[var(--ink)]">
                            Τίτλος προϊόντος
                            <input
                              type="text"
                              value={newTitle}
                              maxLength={PRODUCT_CONSTRAINTS.nameMaxLength}
                              onChange={(e) => {
                                setNewTitle(e.target.value);
                                setPhotoCleared(false);
                                setCreateFeedback(null);
                              }}
                              placeholder="π.χ. Αχλάδια, Τυρόπιτα"
                              className="min-h-[42px] w-full rounded-lg border border-[#c8d0e0] bg-white px-3 py-1.5 text-[0.92rem] font-bold text-[var(--ink)]"
                            />
                          </label>

                          <label className="grid gap-1 text-[0.8rem] font-extrabold text-[var(--ink)]">
                            Κατηγορία
                            <select
                              value={newCategory}
                              onChange={(e) =>
                                setNewCategory(e.target.value as ProductCategoryId)
                              }
                              className="min-h-[42px] w-full rounded-lg border border-[#c8d0e0] bg-white px-2.5 py-1.5 text-[0.88rem] font-bold text-[var(--ink)]"
                            >
                              {PRODUCT_CATEGORIES.map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.icon} {category.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="grid gap-1 text-[0.8rem] font-extrabold text-[var(--ink)]">
                            Τιμή (€)
                            <DecimalEuroInput
                              value={newPrice}
                              min={0.1}
                              ariaLabel="Τιμή νέου προϊόντος σε ευρώ"
                              onCommit={(val) => setNewPrice(val)}
                              className="min-h-[42px] w-full rounded-lg border border-[#c8d0e0] bg-white px-2 py-1.5 text-center text-[0.95rem] font-extrabold tabular-nums text-[var(--ink)]"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={photoLoading || newTitle.trim().length < 2}
                            onClick={() => {
                              setManualImageUrl('');
                              void runPhotoSearch(newTitle);
                            }}
                            className="min-h-[36px] rounded-lg border border-[var(--line)] bg-[#f4f6fc] px-3 py-1 text-[0.8rem] font-black text-[var(--ink)] transition hover:bg-[#e5eaf9] disabled:opacity-50"
                          >
                            {photoLoading ? 'Αναζήτηση...' : '🔍 Εύρεση εικόνας'}
                          </button>

                          {activePreviewImage && (
                            <button
                              type="button"
                              onClick={() => {
                                setPhotoCleared(true);
                                setManualImageUrl('');
                              }}
                              className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2.5 py-1 text-[0.78rem] font-extrabold text-[var(--muted)] transition hover:bg-[#f1f3f8]"
                            >
                              Χωρίς εικόνα
                            </button>
                          )}

                          {photoStatus && (
                            <span className="text-[0.78rem] font-semibold text-[var(--muted)]">
                              {photoStatus}
                            </span>
                          )}
                        </div>

                        <label className="grid gap-1 text-[0.78rem] font-extrabold text-[var(--muted)]">
                          Ή επικολλήστε δικό σας σύνδεσμο εικόνας (προαιρετικό, https://...)
                          <input
                            type="url"
                            value={manualImageUrl}
                            maxLength={PRODUCT_CONSTRAINTS.imageMaxLength}
                            onChange={(e) => {
                              setManualImageUrl(e.target.value);
                              setPhotoCleared(false);
                              setCreateFeedback(null);
                            }}
                            placeholder="https://..."
                            className="min-h-[38px] w-full rounded-lg border border-[#d6ddeb] bg-[#fafbfe] px-2.5 py-1 text-[0.84rem] font-semibold text-[var(--ink)]"
                          />
                        </label>

                        <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                          <button
                            type="button"
                            disabled={createBusy || newTitle.trim().length === 0}
                            onClick={() => void handleSubmitNewProduct()}
                            className="min-h-[42px] rounded-xl bg-[var(--success)] px-4 py-2 text-[0.88rem] font-black text-white shadow-[0_6px_14px_rgba(21,128,61,0.2)] transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {createBusy ? 'Αποθήκευση...' : '＋ Προσθήκη προϊόντος'}
                          </button>

                          {createFeedback && (
                            <span
                              role="status"
                              className={`text-[0.84rem] font-extrabold ${
                                createFeedback.good ? 'text-[var(--success)]' : 'text-[#c2410c]'
                              }`}
                            >
                              {createFeedback.message}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {caregiverNotice && (
                <p
                  role="status"
                  className="mb-2.5 rounded-lg border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2 text-[0.88rem] font-extrabold text-[var(--warn-text)]"
                >
                  {caregiverNotice}
                </p>
              )}

              <div className="space-y-2">
                {PRODUCT_CATEGORIES.map((category) => {
                  const catProducts = products.filter(
                    (p) => (p.category || 'other') === category.id
                  );
                  if (catProducts.length === 0) return null;
                  const isOpen = openStoreCategory === category.id;
                  const enabledCount = catProducts.filter((p) =>
                    enabledProductIds.has(p.id)
                  ).length;
                  const panelId = `store-category-panel-${category.id}`;

                  return (
                    <div
                      key={category.id}
                      className={`overflow-hidden rounded-xl border transition ${
                        isOpen
                          ? 'border-[var(--brand)] bg-white shadow-[0_4px_12px_rgba(38,49,88,0.06)]'
                          : 'border-[var(--line)] bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() =>
                          setOpenStoreCategory((prev) =>
                            prev === category.id ? null : category.id
                          )
                        }
                        className={`flex min-h-[46px] w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left transition ${
                          isOpen
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-dark)]'
                            : 'bg-white text-[var(--ink)] hover:bg-[#f4f6fc]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2 text-[0.9rem] font-black">
                          <span
                            aria-hidden="true"
                            className="w-3.5 shrink-0 text-[0.82rem] text-[var(--brand-dark)]"
                          >
                            {isOpen ? '▾' : '▸'}
                          </span>
                          <span aria-hidden="true">{category.icon}</span>
                          <span className="truncate">{category.label}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[0.78rem] font-extrabold tabular-nums ${
                            enabledCount < catProducts.length
                              ? 'bg-[var(--warn-bg)] text-[var(--warn-text)]'
                              : 'bg-[#f1f4fb] text-[var(--muted)]'
                          }`}
                        >
                          {enabledCount}/{catProducts.length} ενεργά
                        </span>
                      </button>

                      {isOpen && (
                        <div
                          id={panelId}
                          className="grid grid-cols-1 gap-2.5 border-t border-[var(--line)] bg-[#f9faff] p-3 md:grid-cols-2"
                        >
                          {catProducts.map((product) => {
                            const isEnabled = enabledProductIds.has(product.id);
                            const canDelete =
                              Boolean(onDeleteSharedProduct) &&
                              canEditSharedProduct(product, authUser);

                            return (
                              <div
                                key={product.id}
                                className={`grid items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2 ${
                                  canDelete
                                    ? 'grid-cols-[minmax(0,1fr)_74px_38px]'
                                    : 'grid-cols-[minmax(0,1fr)_74px]'
                                }`}
                              >
                                <label className="grid min-w-0 cursor-pointer grid-cols-[22px_40px_minmax(0,1fr)] items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={isEnabled}
                                    onChange={() => onToggleProductEnabled(product.id)}
                                    className="h-5 w-5 accent-[var(--brand)]"
                                  />
                                  <ProductIllustration
                                    id={product.id}
                                    name={product.name}
                                    image={product.image}
                                    size="thumb"
                                    tint={product.tint}
                                    borderTint={product.borderTint}
                                  />
                                  <span className="break-words text-[0.94rem] font-bold leading-snug text-[var(--ink)]">
                                    {product.name}
                                  </span>
                                </label>
                                <DecimalEuroInput
                                  value={product.price}
                                  min={0.1}
                                  ariaLabel={`Τιμή για ${product.name} σε ευρώ (δέχεται και δεκαδικά π.χ. 1,50)`}
                                  onCommit={(nextPrice) => onProductPriceChange(product.id, nextPrice)}
                                  className="min-h-[40px] w-full rounded-lg border border-[#c8d0e0] bg-white px-2 py-1 text-center text-[0.95rem] font-extrabold tabular-nums text-[var(--ink)]"
                                />
                                {canDelete && onDeleteSharedProduct && (
                                  <button
                                    type="button"
                                    disabled={deletingId === product.id}
                                    aria-label={`Διαγραφή ${product.name}`}
                                    title="Διαγραφή προϊόντος"
                                    onClick={async () => {
                                      setDeletingId(product.id);
                                      try {
                                        await onDeleteSharedProduct(product.id);
                                      } finally {
                                        setDeletingId(null);
                                      }
                                    }}
                                    className="grid min-h-[38px] min-w-[38px] place-items-center rounded-lg border border-[#f3d1cd] bg-[#fff5f5] text-[0.95rem] text-[#b42318] transition hover:bg-[#fee4e2] disabled:opacity-45"
                                  >
                                    🗑️
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
              </>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--line)] bg-[#f8faff] px-5 py-3.5 sm:px-6">
            {teacherModalTab === 'settings' ? (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOpenListCategory(null);
                    setOpenStoreCategory(null);
                    onResetSettings();
                  }}
                  className="min-h-[42px] rounded-xl border border-[#e7d6d2] bg-[#faf5f3] px-3.5 py-1.5 text-[0.86rem] font-black text-[#72544f] transition hover:bg-[#f2e8e4]"
                >
                  ↺ Επαναφορά ρυθμίσεων
                </button>
                <span className="text-[0.8rem] font-semibold text-[var(--muted)]">
                  Οι ρυθμίσεις αποθηκεύονται αυτόματα.
                </span>
              </div>
            ) : (
              <span className="text-[0.82rem] font-semibold text-[var(--muted)]">
                Οδηγός χρήσης για εκπαιδευτικούς — Το σουπερμάρκετ
              </span>
            )}
            <button
              type="button"
              onClick={() => setCaregiverOpen(false)}
              className="min-h-[46px] rounded-xl bg-[var(--brand)] px-6 py-2 text-[0.95rem] font-black text-white shadow-[0_6px_14px_rgba(66,99,235,0.22)] transition hover:bg-[var(--brand-dark)]"
            >
              ✓ Έτοιμο
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
