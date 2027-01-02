import { getHeader } from './appHeader';
import { AppDialogs } from './components/AppDialogs';
import { AppHeader } from './components/AppHeader';
import { AppPage } from './components/AppPage';
import { ClearSummaryDialog } from './components/ClearSummaryDialog';
import { Notice } from './components/Notice';
import { WordTypesContext } from './context/WordTypesContext';
import { useApp } from './hooks/useApp';

function App() {
  const app = useApp();
  const {
    dictionary, practice, settings, page, isReviewing, isMixing, isTyping, section, wordsTitle, foundId, open, setOpen,
    isSaving, notice, setNotice, isClearing, setIsClearing, backup, setBackup, openSearch, restore, reset,
  } = app;

  return (
    <>
      {!isSaving && (
        <p role="alert" className="bar shrink-0 bg-bar px-5 py-2.5 text-center text-[15px] font-semibold text-on-bar">
          This browser can’t save your progress: its storage is blocked or full. Keep this page open, and save your progress to a file in Settings.
        </p>
      )}
      {/* A review has no search: it would give the answers away */}
      <AppHeader {...getHeader(app)} onSearch={isMixing || isReviewing || page === 'topics' ? undefined : openSearch} onOpenSettings={() => setOpen('settings')} />
      <WordTypesContext.Provider value={() => app.openPage('word-types')}>
        <AppPage app={app} />
      </WordTypesContext.Provider>

      <AppDialogs
        open={open}
        onOpen={setOpen}
        dictionary={dictionary}
        wordsTitle={wordsTitle}
        foundId={foundId}
        settings={settings}
        onChange={practice.refresh}
        shown={{
          dictionary: page === 'practice' ? dictionary : undefined,
          section: section?.id,
          extra: isTyping ? 'typing' : page === 'grammar' || page === 'grammar-mixed' || page === 'topic' || page === 'word-types' ? 'grammar' : undefined,
        }}
        onReset={reset}
        backup={backup}
        onBackup={setBackup}
        onRestore={restore}
      />

      {notice && <Notice text={notice} onEnd={() => setNotice('')} />}

      {isClearing && (
        <ClearSummaryDialog
          onClose={() => {
            setIsClearing(false);
            window.history.replaceState(null, '', window.location.pathname);
          }}
        />
      )}
    </>
  );
}

export default App;
