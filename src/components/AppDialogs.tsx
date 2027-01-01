import React, { useState } from 'react';
import { Dictionary } from '../dictionaries';
import { Backup } from '../progress/backup';
import { Settings } from '../settings';
import { AllWords } from './AllWords';
import { describeBackup } from './BackupSection';
import { ConfirmDialog } from './ConfirmDialog';
import { ResetDialog } from './ResetDialog';
import { SettingsPanel } from './SettingsPanel';
import { WordsList } from './WordsList';

/** The search, the words of the list, the settings and "Reset progress". */
export type OpenWindow = 'all' | 'list' | 'settings' | 'reset' | null;

interface AppDialogsProps {
  open: OpenWindow;
  onOpen: (open: OpenWindow) => void;
  /** The list that was opened last, with the title of its words and the one that the search found. */
  dictionary?: Dictionary;
  wordsTitle: string;
  foundId?: string;
  settings: Settings;
  /** Something was marked, so the exercise has to look again. */
  onChange: () => void;
  onOpenList: (dictionary: Dictionary, word?: string) => void;
  onOpenTopic: (id: string) => void;
  /** What is on the screen, for "Reset progress". */
  shown: Pick<React.ComponentProps<typeof ResetDialog>, 'dictionary' | 'section' | 'extra'>;
  onReset: React.ComponentProps<typeof ResetDialog>['onReset'];
  /** A progress file that was chosen and waits for a yes. */
  backup: Backup | null;
  onBackup: (backup: Backup | null) => void;
  onRestore: (backup: Backup) => void;
}

/** Everything that opens over the page. */
export const AppDialogs: React.FC<AppDialogsProps> = ({
  open,
  onOpen,
  dictionary,
  wordsTitle,
  foundId,
  settings,
  onChange,
  onOpenList,
  onOpenTopic,
  shown,
  onReset,
  backup,
  onBackup,
  onRestore,
}) => {
  /** Kept after a result was followed, so that the learner can go on with the others. */
  const [lastSearch, setLastSearch] = useState('');
  const close = () => onOpen(null);
  return (
    <>
      {open === 'list' && dictionary && (
        <WordsList dictionary={dictionary} title={wordsTitle} foundId={foundId} onChange={onChange} onClose={close} />
      )}
      {open === 'all' && <AllWords lastSearch={lastSearch} onSearch={setLastSearch} onChange={onChange} onOpenList={onOpenList} onOpenTopic={onOpenTopic} onClose={close} />}
      {open === 'settings' && (
        <SettingsPanel
          settings={settings}
          onReset={() => onOpen('reset')}
          onOpenBackup={newBackup => {
            onBackup(newBackup);
            close();
          }}
          onClose={close}
        />
      )}
      {backup && (
        <ConfirmDialog
          title="Restore progress?"
          message={`${describeBackup(backup)} This will be added to the progress on this device. Nothing learned here will be lost.`}
          confirmLabel="Restore"
          isDanger={false}
          onConfirm={() => onRestore(backup)}
          onCancel={() => onBackup(null)}
        />
      )}
      {open === 'reset' && <ResetDialog {...shown} onReset={onReset} onCancel={close} />}
    </>
  );
};
