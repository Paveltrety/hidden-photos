import { useEffect, useRef, useState } from 'react';
import { apiError, type PrivateApi } from '@/lib/api';
import { formatDay } from '@/lib/calendar';
import { preparePhoto } from '@/lib/preparePhoto';
import type { CalendarDay, Role } from '@/lib/types';
import { Icon } from './Icon';

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxBytes = 10 * 1024 * 1024;

export function PhotoDialog({ api, day, role, onClose, onPhotoChanged }: { api: PrivateApi; day: CalendarDay; role: Role; onClose: () => void; onPhotoChanged: (hasPhoto: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const mutation = useRef<AbortController | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(day.hasPhoto);
  const [photoError, setPhotoError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState<'prepare' | 'upload' | 'delete' | null>(null);
  const [progress, setProgress] = useState(0);
  const [revision, setRevision] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const hasPhoto = day.hasPhoto;
  const isEditor = role === 'editor';

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { element?.close(); document.body.style.overflow = oldOverflow; };
  }, []);

  useEffect(() => () => mutation.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | null = null;
    setPhotoUrl(null);
    setPhotoError('');
    setLoading(hasPhoto);
    if (hasPhoto) {
      void api.getPhoto(day.date, controller.signal).then((blob) => {
        if (controller.signal.aborted) return;
        if (blob.type !== 'image/jpeg') throw new Error('Unexpected image type');
        url = URL.createObjectURL(blob);
        setPhotoUrl(url);
      }).catch((error) => {
        if (!controller.signal.aborted) setPhotoError(apiError(error, 'Не удалось загрузить фотографию.'));
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, day.date, hasPhoto, revision]);

  const upload = async (file?: File) => {
    if (!file || !isEditor || mutation.current) return;
    setActionError('');
    setConfirmDelete(false);
    if (!allowedTypes.includes(file.type)) { setActionError('Выберите JPEG, PNG или WebP. HEIC нужно предварительно конвертировать.'); return; }
    const controller = new AbortController();
    mutation.current = controller;
    setBusy('prepare');
    setProgress(0);
    try {
      let preparedFile: File;
      try {
        preparedFile = await preparePhoto(file);
      } catch {
        if (!controller.signal.aborted) setActionError('Не удалось обработать фотографию. Попробуйте выбрать другой файл.');
        return;
      }
      if (controller.signal.aborted) return;
      if (preparedFile.size > maxBytes) { setActionError('Размер обработанного фото превышает 10 МБ.'); return; }
      setBusy('upload');
      await api.uploadPhoto(day.date, preparedFile, (value) => { if (!controller.signal.aborted) setProgress(value); }, controller.signal);
      if (controller.signal.aborted) return;
      onPhotoChanged(true);
      setRevision((value) => value + 1);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(apiError(error, 'Не удалось сохранить фотографию.'));
    } finally {
      if (!controller.signal.aborted) { mutation.current = null; setBusy(null); }
    }
  };

  const remove = async () => {
    if (!isEditor || mutation.current) return;
    setActionError('');
    setConfirmDelete(false);
    const controller = new AbortController();
    mutation.current = controller;
    setBusy('delete');
    try {
      await api.deletePhoto(day.date, controller.signal);
      if (!controller.signal.aborted) onPhotoChanged(false);
    } catch (error) {
      if (!controller.signal.aborted) setActionError(apiError(error, 'Не удалось удалить фотографию.'));
    } finally {
      if (!controller.signal.aborted) { mutation.current = null; setBusy(null); }
    }
  };

  return (
    <dialog ref={dialog} className={`photo-dialog${isEditor ? ' is-editor' : ''}`} aria-labelledby="photo-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }} onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div className="dialog-inner">
        <header className="dialog-header"><div><h2 id="photo-title">{formatDay(day.date)}</h2><p>{isEditor ? hasPhoto ? 'Фотография загружена' : 'Добавьте фотографию' : 'Фотография дня'}</p></div><button className="icon-button" aria-label="Закрыть" disabled={!!busy} onClick={onClose}><Icon name="close" /></button></header>
        <div className={`photo-area ${photoUrl ? 'has-image' : ''}`} aria-busy={loading || !!busy}>
          {loading ? <><span className="spinner" /><span>Загрузка фото…</span></> : photoError ? <><Icon name="image" /><p>{photoError}</p><button className="text-button" onClick={() => setRevision((value) => value + 1)}>Повторить</button></> : photoUrl ? (
            // Authentication is applied to the blob request, not to an image URL or Next.js image proxy.
            <img src={photoUrl} alt={`Фотография за ${formatDay(day.date)}`} draggable={false} onError={() => { setPhotoError('Не удалось показать фотографию.'); setPhotoUrl(null); }} />
          ) : <><div className="empty-photo-icon"><Icon name="image" /></div><strong>Здесь пока нет фото</strong>{isEditor && <span>JPEG, PNG или WebP · фото уменьшается автоматически</span>}</>}
        </div>
        {actionError && <p className="notice" role="alert">{actionError}</p>}
        {isEditor && <div className="dialog-actions">
          <input ref={fileInput} type="file" accept={allowedTypes.join(',')} hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void upload(file); }} />
          <button className="button primary" disabled={!!busy} onClick={() => fileInput.current?.click()}><Icon name="upload" />{busy === 'prepare' ? 'Обрабатываем фото…' : busy === 'upload' ? progress === 100 ? 'Сохраняем…' : `Загрузка ${progress}%` : hasPhoto ? 'Заменить фото' : 'Загрузить фото'}</button>
          {busy === 'upload' && <progress className="upload-progress" max={100} value={progress} aria-label="Загрузка фотографии" />}
          {hasPhoto && (confirmDelete ? <div className="delete-confirm"><p>Удалить фотографию за {formatDay(day.date)}?</p><div><button className="button secondary" onClick={() => setConfirmDelete(false)}>Отмена</button><button className="button danger" onClick={() => void remove()}>Удалить</button></div></div> : <button className="button danger-outline" disabled={!!busy} onClick={() => setConfirmDelete(true)}><Icon name="trash" />{busy === 'delete' ? 'Удаляем…' : 'Удалить фото'}</button>)}
        </div>}
      </div>
    </dialog>
  );
}
