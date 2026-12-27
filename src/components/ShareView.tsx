import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  LogIn,
  LogOut,
  RefreshCw,
  Smartphone,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import type { GroupResult, GroupingMode, Student } from '../types';
import {
  createOrSyncShare,
  revokeShareLink,
  rotateShareLink,
  signInTeacher,
  signOutTeacher,
} from '../firebase';

interface ShareViewProps {
  user: User | null;
  authReady: boolean;
  activeShareCode: string | null;
  title: string;
  mode: GroupingMode;
  students: Student[];
  groups: GroupResult[];
  extraColumns: string[];
  onChangeShareCode: (code: string | null) => void;
  onOpenStudentPreview: () => void;
  onRequestRotateConfirm: (runRotate: () => Promise<void>) => void;
  onRequestRevokeConfirm: (runRevoke: () => Promise<void>) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onGoToSetup: () => void;
}

export function ShareView({
  user,
  authReady,
  activeShareCode,
  title,
  mode,
  students,
  groups,
  extraColumns,
  onChangeShareCode,
  onOpenStudentPreview,
  onRequestRotateConfirm,
  onRequestRevokeConfirm,
  onNotify,
  onGoToSetup,
}: ShareViewProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const totalMembers = groups.reduce((sum, g) => sum + g.members.length, 0);
  const hasGroups = groups.length > 0 && totalMembers > 0;

  const shareUrl = activeShareCode
    ? `${window.location.origin}/?share=${encodeURIComponent(activeShareCode)}`
    : '';

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handleSignIn = async () => {
    setErrorText(null);
    setBusy(true);
    try {
      await signInTeacher();
      onNotify('已登入老師帳號，現在可建立與管理雲端分享連結', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '登入失敗';
      if (msg.includes('popup-closed')) {
        setErrorText('已取消登入視窗，請再試一次。');
      } else {
        setErrorText('無法完成 Google 登入，請確認瀏覽器未封鎖彈跳視窗。');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutTeacher();
    onNotify('已登出 Google 帳號', 'info');
  };

  const handleCreateOrSync = async () => {
    if (!user) return;
    if (!hasGroups) {
      onNotify('請先完成分組再產生分享連結', 'error');
      return;
    }
    setErrorText(null);
    setBusy(true);
    try {
      const code = await createOrSyncShare({
        userId: user.uid,
        existingCode: activeShareCode,
        title,
        mode,
        students,
        groups,
        extraColumns,
      });
      onChangeShareCode(code);
      onNotify(
        activeShareCode === code ? '已同步最新名單至分享連結' : '已產生分享連結與 QR Code',
        'success'
      );
    } catch {
      setErrorText('無法連線至雲端資料庫，請確認網路連線後再試一次。');
    } finally {
      setBusy(false);
    }
  };

  const performRotate = async () => {
    if (!user) return;
    setErrorText(null);
    setBusy(true);
    try {
      const newCode = await rotateShareLink({
        userId: user.uid,
        oldCode: activeShareCode,
        title,
        mode,
        students,
        groups,
        extraColumns,
      });
      onChangeShareCode(newCode);
      onNotify('已更換新網址，舊連結已立即失效', 'success');
    } catch {
      setErrorText('更換網址失敗，請確認網路連線後再試。');
    } finally {
      setBusy(false);
    }
  };

  const performRevoke = async () => {
    if (!user || !activeShareCode) return;
    setErrorText(null);
    setBusy(true);
    try {
      await revokeShareLink(user.uid, activeShareCode);
      onChangeShareCode(null);
      onNotify('分享連結已停用並清除雲端名單', 'info');
    } catch {
      setErrorText('停用連結失敗，請確認網路連線後再試。');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('已複製分享網址', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('複製失敗，請手動選取網址複製', 'error');
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `分組QRCode_${activeShareCode || 'share'}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            步驟 4 · 產生學生唯讀網址與 QR Code
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
            分享分組名單
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            學生掃描 QR Code 或開啟網址即可搜尋自己的組別，無需登入且無法修改名單。
          </p>
        </div>

        {authReady && user && (
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="truncate max-w-[200px]">{user.email}</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              登出
            </button>
          </div>
        )}
      </div>

      {errorText && (
        <div className="flex items-start gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-900">
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <p>{errorText}</p>
        </div>
      )}

      {!hasGroups ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
            <Link2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">請先完成分組再建立分享連結</h2>
          <p className="text-sm text-slate-600">
            產生分組結果後，即可將最新名單發布至雲端並顯示 QR Code 供學生掃描。
          </p>
          <button
            type="button"
            onClick={onGoToSetup}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-xl transition-colors cursor-pointer"
          >
            前往設定並分組
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: QR Code Stage */}
          <section className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-[380px]">
            {activeShareCode && qrDataUrl ? (
              <div className="space-y-4 w-full flex flex-col items-center">
                <div className="p-4 bg-white border border-slate-200 rounded-2xl">
                  <img
                    src={qrDataUrl}
                    alt={`分享連結 QR Code（代號 ${activeShareCode}）`}
                    className="w-60 h-60 block"
                  />
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    分享代號：<span className="font-mono font-semibold text-slate-900">{activeShareCode}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    學生使用手機相機掃描即可唯讀查詢
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  下載 QR Code 圖片
                </button>
              </div>
            ) : (
              <div className="space-y-3 max-w-xs">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Link2 className="w-8 h-8" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  尚未發布分享連結
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {user
                    ? '點擊右側「產生分享連結」，系統將立即建立專屬網址與 QR Code。'
                    : '登入 Google 帳號後即可將本次分組發布為學生專屬的唯讀分享網址。'}
                </p>
              </div>
            )}
          </section>

          {/* Right: Controls */}
          <section className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-6 space-y-6">
            {!authReady ? (
              <p className="text-sm text-slate-500">正在確認登入狀態…</p>
            ) : !user ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">登入老師帳號以管理分享網址</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  為了確保只有您本人能更新分組名單、更換網址或讓舊連結失效，建立雲端分享連結前需先使用 Google 帳號登入。學生檢視時完全不需登入。
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSignIn()}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {busy ? '登入中…' : '使用 Google 帳號登入'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStudentPreview}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    先預覽學生手機畫面
                  </button>
                </div>
              </div>
            ) : !activeShareCode ? (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-slate-900">準備發布「{title || '課堂分組名單'}」</h2>
                <p className="text-sm text-slate-600 tabular-nums leading-relaxed">
                  目前共 {groups.length} 組、{totalMembers} 人。點擊下方按鈕後會建立一組隨機分享代號並儲存於雲端。
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateOrSync()}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    {busy ? '建立中…' : '產生分享連結'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStudentPreview}
                    className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    模擬學生手機檢視
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <label htmlFor="share-url-input" className="block text-sm font-medium text-slate-800 mb-2">
                    學生專用檢視網址（唯讀）
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="share-url-input"
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copied ? '已複製' : '複製'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateOrSync()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                    同步最新名單到網址
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRequestRotateConfirm(performRotate)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    更換網址（失效舊連結）
                  </button>

                  <button
                    type="button"
                    onClick={onOpenStudentPreview}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    模擬學生手機檢視
                  </button>

                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    新分頁開啟學生頁
                  </a>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 leading-relaxed max-w-md">
                    按下「更換網址」後，系統會產生全新分享代號並清除舊連結資料；學生若打開舊網址將看到「此連結已失效，請向老師確認最新名單」。
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRequestRevokeConfirm(performRevoke)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    停用連結
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
