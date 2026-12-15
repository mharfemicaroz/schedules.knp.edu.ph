import React from 'react';
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, ModalFooter,
  Button, VStack, Text, Progress, Alert, AlertIcon } from '@chakra-ui/react';
import { lockAllSchedules } from '../utils/lockAllSchedules';

export default function LockAllSchedulesModal({ isOpen, onClose, schoolyear, semester, lockBatch, onUpdated }) {
  const [busy, setBusy] = React.useState(false);
  const [progress, setProgress] = React.useState(null);
  const [error, setError] = React.useState('');
  React.useEffect(() => { if (isOpen) { setProgress(null); setError(''); } }, [isOpen]);
  const start = async () => {
    if (busy) return;
    setBusy(true); setError(''); setProgress({ percent: 0, processed: 0, total: 0, locked: 0 });
    try { await lockAllSchedules({ schoolyear, semester, lockBatch, onProgress: setProgress }); }
    catch (e) { setError(e?.message || 'Could not finish locking schedules.'); }
    finally {
      try { await onUpdated(); } catch { setError(previous => previous || 'Reload Course Loading to see the latest lock status.'); }
      setBusy(false);
    }
  };
  return <Modal isOpen={isOpen} onClose={busy ? () => {} : onClose} closeOnOverlayClick={!busy} closeOnEsc={!busy} isCentered>
    <ModalOverlay /><ModalContent>
      <ModalHeader>Lock All Schedules</ModalHeader><ModalCloseButton isDisabled={busy} />
      <ModalBody><VStack align="stretch" spacing={4}>
        <Text>Lock all saved schedules in <strong>{schoolyear} · {semester}</strong>, across all programs and all three views.</Text>
        <Text fontSize="sm">Already locked schedules are skipped. Unsaved drafts and schedules saved after this run starts are not included. Locked schedules cannot be edited until an admin unlocks them.</Text>
        {progress && <>
          <Text fontWeight="bold" aria-live="polite">{progress.percent}% {progress.done ? 'complete' : '— locking schedules'}</Text>
          <Progress value={progress.percent} hasStripe={busy} isAnimated={busy} colorScheme="blue" rounded="md" aria-label="Lock all schedules progress" />
          <Text fontSize="sm">{!progress.total && !progress.done ? 'Preparing schedule batches…' : `${progress.processed} / ${progress.total} schedules processed · ${progress.locked} newly locked`}</Text>
        </>}
        {progress?.done && !error && <Alert status="success"><AlertIcon />{progress.total ? 'All schedules included in this run are locked.' : 'No saved schedules found for this school year and semester.'}</Alert>}
        {error && <Alert status="error"><AlertIcon /><Text>{error} Completed batches remain locked. Retry safely skips them.</Text></Alert>}
      </VStack></ModalBody>
      <ModalFooter gap={3}>
        <Button variant="ghost" onClick={onClose} isDisabled={busy}>{progress?.done ? 'Close' : 'Cancel'}</Button>
        {!progress?.done || error ? <Button colorScheme="red" onClick={start} isLoading={busy} loadingText="Locking" isDisabled={!schoolyear || !semester}>{error ? 'Retry Lock All' : 'Lock All'}</Button> : null}
      </ModalFooter>
    </ModalContent>
  </Modal>;
}
