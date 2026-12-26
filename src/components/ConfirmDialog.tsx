import React from 'react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** False for actions that delete nothing. */
  isDanger?: boolean;
  /** Something has to be chosen first. */
  isDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra controls between the message and the buttons. */
  children?: React.ReactNode;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  message,
  confirmLabel,
  isDanger = true,
  isDisabled = false,
  onConfirm,
  onCancel,
  children,
}) => (
  <Modal labelledBy="confirm-title" onClose={onCancel}>
    <div className="overflow-y-auto px-6 pb-2 pt-6">
      <h2 id="confirm-title" className="text-[21px] font-bold">
        {title}
      </h2>
      <p className="mt-2 text-muted">{message}</p>
      {children}
    </div>
    {/* Always on the screen, however long the text is */}
    <div className="flex shrink-0 justify-end gap-2 px-6 pb-6 pt-4">
      <Button onClick={onCancel} variant="outline">
        Cancel
      </Button>
      <Button onClick={onConfirm} disabled={isDisabled} variant={isDanger ? 'danger' : 'primary'}>
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);
