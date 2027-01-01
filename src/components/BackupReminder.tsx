import React, { useState } from 'react';
import { countUnsaved, remindLater, saveBackup } from '../progress/backup';

/** Reminds of the progress file when much was learned since the last one. "Later" hides it for a week. */
export const BackupReminder: React.FC = () => {
  const [isSaved, setIsSaved] = useState(false);
  const [isLater, setIsLater] = useState(false);
  const unsaved = isLater ? undefined : countUnsaved();
  if (isSaved) {
    return (
      <p role="status" className="read-card mt-3 px-4 py-3 text-[15px] font-semibold">
        Saved. Keep the file: “Restore” in Settings opens it.
      </p>
    );
  }
  if (unsaved === undefined) return null;
  return (
    <section aria-label="Progress file" className="read-card mt-3 px-4 pb-1 pt-3">
      <p className="text-[15px] leading-snug">
        <b>{unsaved.toLocaleString('en')} learned words and phrases</b> are only in this browser. Save your progress to a file to keep it safe.
      </p>
      <div className="-ml-3 flex flex-wrap gap-x-2">
        <button type="button" data-still onClick={async () => (await saveBackup()) && setIsSaved(true)} className="text-button">
          Save to a file
        </button>
        <button
          type="button"
          data-still
          onClick={() => {
            remindLater();
            setIsLater(true);
          }}
          className="text-button"
        >
          Later
        </button>
      </div>
    </section>
  );
};
