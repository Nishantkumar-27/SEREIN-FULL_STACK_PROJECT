import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const DB_NAME = 'serein_photo_gallery_v3';
const STORE_NAME = 'gallery_records';
const INIT_RECORD_ID = '__serein_gallery_initialized__';
const SETTINGS_KEY = 'serein_gallery_settings_v3';
const DAY = 24 * 60 * 60 * 1000;
const TODAY = () => new Date().toISOString().slice(0, 10);

const DEFAULT_SETTINGS = { decayIntervalDays: 30, decayRate: 1, timeScale: 1 };

const sampleRecords = [
  {
    id: 'sample-01', kind: 'photo', title: 'A slower kind of morning', date: '2024-05-18', location: 'Coastal road', album: 'Little moments', mood: 'Peaceful', note: 'Coffee in hand, the sea in front of us, and absolutely nowhere else to be.', tags: ['morning', 'sea'], favorite: true, isMemory: true,
    photo: 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?w=1400&q=88', createdAt: Date.now() - 100 * DAY, lastViewedAt: Date.now() - 38 * DAY, lastCaredAt: Date.now() - 38 * DAY,
  },
  {
    id: 'sample-02', kind: 'photo', title: 'Sunday, in soft light', date: '2023-11-06', location: 'At home', album: 'Everyday', mood: 'Warm', note: 'A quiet afternoon with familiar faces and the window open.', tags: ['home', 'weekend'], favorite: false, isMemory: true,
    photo: 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?w=1400&q=88', createdAt: Date.now() - 80 * DAY, lastViewedAt: Date.now() - 13 * DAY, lastCaredAt: Date.now() - 13 * DAY,
  },
  {
    id: 'sample-03', kind: 'photo', title: 'Somewhere along the hills', date: '2022-10-02', location: 'The mountains', album: 'Getaways', mood: 'Free', note: 'We took the longer road and found this view by accident.', tags: ['travel', 'mountains'], favorite: true, isMemory: true,
    photo: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1400&q=88', createdAt: Date.now() - 180 * DAY, lastViewedAt: Date.now() - 90 * DAY, lastCaredAt: Date.now() - 90 * DAY,
  },
  {
    id: 'sample-04', kind: 'photo', title: 'A little colour for the day', date: '2024-02-14', location: 'Flower market', album: 'Little moments', mood: 'Joyful', note: 'A reminder that ordinary days can still surprise you.', tags: ['flowers', 'colour'], favorite: false, isMemory: false,
    photo: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1400&q=88', createdAt: Date.now() - 68 * DAY, lastViewedAt: Date.now() - 51 * DAY, lastCaredAt: Date.now() - 51 * DAY,
  },
  {
    id: 'sample-05', kind: 'photo', title: 'The city after rain', date: '2023-08-21', location: 'Old town', album: 'Getaways', mood: 'Dreamy', note: 'Street lights reflected in the road. The city felt like a film set.', tags: ['city', 'night'], favorite: false, isMemory: false,
    photo: 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=1400&q=88', createdAt: Date.now() - 120 * DAY, lastViewedAt: Date.now() - 23 * DAY, lastCaredAt: Date.now() - 23 * DAY,
  },
  {
    id: 'sample-06', kind: 'photo', title: 'An open window', date: '2024-06-01', location: 'The old house', album: 'Everyday', mood: 'Calm', note: 'Nothing dramatic happened. That is exactly why I want to remember it.', tags: ['home', 'light'], favorite: false, isMemory: true,
    photo: 'https://images.unsplash.com/photo-1449247709967-d4461a6a6103?w=1400&q=88', createdAt: Date.now() - 40 * DAY, lastViewedAt: Date.now() - 6 * DAY, lastCaredAt: Date.now() - 6 * DAY,
  },
];

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local gallery storage'));
  });
}

async function readAllRecords() {
  try {
    const db = await openDatabase();
    const records = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
    db.close();
    const initialized = records.some((record) => record.id === INIT_RECORD_ID);
    const savedRecords = records.filter((record) => record.id !== INIT_RECORD_ID);
    if (initialized) return savedRecords;
    if (savedRecords.length) {
      await writeAllRecords(savedRecords);
      return savedRecords;
    }
    await writeAllRecords(sampleRecords);
    return sampleRecords;
  } catch {
    try {
      const saved = JSON.parse(localStorage.getItem(`${DB_NAME}_fallback`) || 'null');
      if (Array.isArray(saved)) return saved;
    } catch { /* use demo content */ }
    return sampleRecords;
  }
}

async function writeAllRecords(records) {
  try {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.clear();
      store.put({ id: INIT_RECORD_ID, kind: 'system' });
      records.forEach((record) => store.put(record));
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Gallery save was interrupted'));
    });
    db.close();
  } catch (error) {
    try { localStorage.setItem(`${DB_NAME}_fallback`, JSON.stringify(records)); }
    catch { throw new Error('The browser storage is full. Export a backup and remove some large photos.'); }
  }
}

function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; }
  catch { return DEFAULT_SETTINGS; }
}

function id() {
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return 'Date not set';
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, options);
}

function clarityFor(record, now, settings, extraDays = 0) {
  const anchor = Number(record.lastCaredAt || record.createdAt || now);
  const elapsedDays = Math.max(0, ((now - anchor) / DAY) + extraDays) * settings.timeScale;
  const loss = (elapsedDays / Math.max(1, settings.decayIntervalDays)) * 20 * settings.decayRate;
  return Math.max(18, Math.min(100, 100 - loss));
}

function buildPhotoFilter(clarity, original = false, adjustments = {}) {
  if (original) return 'none';
  const saturation = Math.max(10, clarity) * ((adjustments.saturation ?? 100) / 100);
  const sepia = Math.max(0, (100 - clarity) * 0.0048) + ((adjustments.warmth || 0) / 100) * 0.45;
  const brightness = (0.88 + (clarity / 100) * 0.12) * ((adjustments.brightness ?? 100) / 100);
  const contrast = 0.92 + (clarity / 100) * 0.08;
  return `saturate(${saturation}%) sepia(${sepia}) brightness(${brightness}) contrast(${contrast})`;
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The selected image could not be read.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('The selected file is not a supported image.'));
      image.onload = () => {
        const maxSide = 2200;
        const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('Image processing is not available.'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function makeDownload(photo, title) {
  fetch(photo).then((response) => response.blob()).then((blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(title || 'memory').replace(/[^a-z0-9-_ ]/gi, '').trim().replace(/\s+/g, '-') || 'memory'}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }).catch(() => window.alert('This image could not be downloaded.'));
}

function App() {
  const [records, setRecords] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const [activeTab, setActiveTab] = useState('photos');
  const [photoFilter, setPhotoFilter] = useState('all');
  const [activeAlbum, setActiveAlbum] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSelect, setShowSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [toast, setToast] = useState('');
  const [uploading, setUploading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [openedAt, setOpenedAt] = useState(Date.now());
  const [heat, setHeat] = useState(0);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [slideshow, setSlideshow] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dailyIndex, setDailyIndex] = useState(0);
  const [form, setForm] = useState({ title: '', date: TODAY(), location: '', album: 'Unsorted', mood: 'Warm', note: '', attachedPhotoId: '' });
  const fileInputRef = useRef(null);
  const importInputRef = useRef(null);
  const searchInputRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    let alive = true;
    readAllRecords().then((items) => {
      if (alive) { setRecords(items); setLoaded(true); }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!loaded) return undefined;
    const timer = window.setTimeout(() => {
      writeAllRecords(records).catch((error) => setToast(error.message));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [records, loaded]);

  useEffect(() => {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* settings are optional */ }
  }, [settings]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedId) { setHeat(0); setSlideshow(false); return undefined; }
    const timer = window.setInterval(() => setHeat(Math.min(1, (Date.now() - openedAt) / 45000)), 300);
    return () => window.clearInterval(timer);
  }, [selectedId, openedAt]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const photoRecords = useMemo(() => records.filter((record) => record.kind !== 'memory' && record.photo), [records]);
  const memoryRecords = useMemo(() => records.filter((record) => record.kind === 'memory' || record.isMemory), [records]);
  const albums = useMemo(() => {
    const counts = new Map();
    photoRecords.forEach((record) => {
      const album = record.album || 'Unsorted';
      counts.set(album, (counts.get(album) || 0) + 1);
    });
    records.filter((record) => record.kind === 'album-marker').forEach((record) => {
      const album = record.album || record.title;
      if (album && !counts.has(album)) counts.set(album, 0);
    });
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [photoRecords, records]);

  const selected = records.find((record) => record.id === selectedId) || null;
  const dailyMemories = memoryRecords.filter((record) => !record.unlockAt || record.unlockAt <= TODAY());
  const dailyMemory = dailyMemories.length ? dailyMemories[dailyIndex % dailyMemories.length] : null;
  const favoritesCount = photoRecords.filter((record) => record.favorite).length;
  const avgClarity = photoRecords.length ? Math.round(photoRecords.reduce((total, record) => total + clarityFor(record, now, settings), 0) / photoRecords.length) : 100;
  const needsCare = photoRecords.filter((record) => clarityFor(record, now, settings) < 82).length;

  const visiblePhotos = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    let items = photoRecords.filter((record) => {
      if (activeTab === 'favorites' && !record.favorite) return false;
      if (activeTab === 'care' && clarityFor(record, now, settings) >= 82) return false;
      if (activeTab === 'photos' && photoFilter === 'recent' && (now - Number(record.createdAt || 0)) > 30 * DAY) return false;
      if (activeTab === 'photos' && photoFilter === 'fading' && clarityFor(record, now, settings) >= 82) return false;
      if (activeAlbum && activeTab === 'photos' && (record.album || 'Unsorted') !== activeAlbum) return false;
      const haystack = [record.title, record.note, record.location, record.album, ...(record.tags || [])].join(' ').toLowerCase();
      return !normalized || haystack.includes(normalized);
    });
    items = [...items];
    if (sortBy === 'newest') items.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    if (sortBy === 'oldest') items.sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
    if (sortBy === 'title') items.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    if (sortBy === 'viewed') items.sort((a, b) => Number(b.lastViewedAt || 0) - Number(a.lastViewedAt || 0));
    if (sortBy === 'fading') items.sort((a, b) => clarityFor(a, now, settings) - clarityFor(b, now, settings));
    return items;
  }, [photoRecords, search, activeTab, photoFilter, activeAlbum, sortBy, now, settings]);

  const visibleMemories = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return [...memoryRecords].filter((record) => [record.title, record.note, record.location, record.mood].join(' ').toLowerCase().includes(normalized)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [memoryRecords, search]);

  const updateRecord = useCallback((recordId, changes) => {
    const oldRecord = records.find((record) => record.id === recordId);
    if (!oldRecord) return;
    const updated = { ...oldRecord, ...changes };
    setRecords((current) => current.map((record) => record.id === recordId ? updated : record));
  }, [records]);

  function notify(message) { setToast(message); }

  function openPhoto(record) {
    setSelectedId(record.id);
    setCompareOriginal(false);
    setZoom(1);
    setRotation(0);
    const viewed = { ...record, lastViewedAt: Date.now() };
    setRecords((current) => current.map((item) => item.id === record.id ? viewed : item));
    setOpenedAt(Date.now());
  }

  function closeLightbox() {
    setSelectedId(null);
    setCompareOriginal(false);
    setSlideshow(false);
    setHeat(0);
    setZoom(1);
    setRotation(0);
  }

  function changeSelected(delta) {
    if (!selected) return;
    const list = activeTab === 'memories' ? visibleMemories : visiblePhotos;
    const currentIndex = Math.max(0, list.findIndex((item) => item.id === selected.id));
    const next = list[(currentIndex + delta + list.length) % list.length];
    if (next) openPhoto(next);
  }

  useEffect(() => {
    if (!selectedId) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') closeLightbox();
      const editing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName);
      if (!editing && event.key === 'ArrowRight') changeSelected(1);
      if (!editing && event.key === 'ArrowLeft') changeSelected(-1);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // selectedId intentionally controls the listener lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selected, visiblePhotos, visibleMemories]);

  useEffect(() => {
    function onSearchShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onSearchShortcut);
    return () => window.removeEventListener('keydown', onSearchShortcut);
  }, []);

  useEffect(() => {
    if (!slideshow || !selectedId) return undefined;
    const timer = window.setInterval(() => changeSelected(1), 3200);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideshow, selectedId, visiblePhotos, visibleMemories]);

  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file.type.startsWith('image/'));
    if (!files.length) { notify('Choose one or more image files to upload.'); return; }
    if (files.some((file) => file.size > 24 * 1024 * 1024)) { notify('Each image must be under 24 MB.'); return; }
    setUploading(true);
    const today = TODAY();
    const added = [];
    try {
      for (const file of files) {
        const photo = await compressImage(file);
        const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled photograph';
        added.push({
          id: id(), kind: 'photo', title, date: today, location: '', album: 'Unsorted', mood: 'Warm', note: '', tags: [],
          favorite: false, isMemory: false, brightness: 100, saturation: 100, warmth: 0, photo, createdAt: Date.now(), lastViewedAt: Date.now(), lastCaredAt: Date.now(),
        });
      }
      setRecords((current) => [...added, ...current]);
      setActiveTab('photos');
      setActiveAlbum('');
      setPhotoFilter('all');
      notify(`${added.length} photo${added.length === 1 ? '' : 's'} added to your archive.`);
    } catch (error) {
      notify(error.message || 'One of the images could not be added.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function openMemoryForm() {
    setEditingMemoryId(null);
    setForm({ title: '', date: TODAY(), location: '', album: 'Unsorted', mood: 'Warm', note: '', attachedPhotoId: '' });
    setFormOpen(true);
  }

  function saveMemory(event) {
    event.preventDefault();
    if (!form.title.trim() || !form.note.trim()) { notify('Add a title and a few words about this memory.'); return; }
    const attached = records.find((record) => record.id === form.attachedPhotoId && record.photo);
    if (editingMemoryId) {
      const previous = records.find((record) => record.id === editingMemoryId);
      if (!previous) return;
      const updated = { ...previous, title: form.title.trim(), date: form.date || TODAY(), location: form.location.trim(), mood: form.mood, note: form.note.trim(), isMemory: true, photo: attached?.photo || previous.photo || '' };
      setRecords((current) => current.map((record) => record.id === editingMemoryId ? updated : record));
      notify('Memory updated.');
    } else {
      const record = {
        id: id(), kind: 'memory', title: form.title.trim(), date: form.date || TODAY(), location: form.location.trim(), album: form.album || 'Unsorted',
        mood: form.mood, note: form.note.trim(), tags: [], favorite: false, isMemory: true, photo: attached?.photo || '',
        createdAt: Date.now(), lastViewedAt: Date.now(), lastCaredAt: Date.now(),
      };
      setRecords((current) => [record, ...current]);
      notify('Your memory has been saved.');
    }
    setEditingMemoryId(null);
    setFormOpen(false);
    setActiveTab('memories');
  }

  function editMemory(memory) {
    setEditingMemoryId(memory.id);
    setForm({ title: memory.title || '', date: memory.date || TODAY(), location: memory.location || '', album: memory.album || 'Unsorted', mood: memory.mood || 'Warm', note: memory.note || '', attachedPhotoId: '' });
    setFormOpen(true);
  }

  function toggleFavorite(record) {
    updateRecord(record.id, { favorite: !record.favorite });
    notify(record.favorite ? 'Removed from favourites.' : 'Added to favourites.');
  }

  function deleteRecord(recordId) {
    const record = records.find((item) => item.id === recordId);
    if (!record || !window.confirm(`Delete “${record.title}” from this device?`)) return;
    setRecords((current) => current.filter((item) => item.id !== recordId));
    setSelectedIds((current) => current.filter((value) => value !== recordId));
    if (selectedId === recordId) closeLightbox();
    notify('Item deleted from this device.');
  }

  function removeMemoryEntry(memory) {
    if (memory.kind === 'memory') {
      deleteRecord(memory.id);
      return;
    }
    if (!window.confirm(`Remove “${memory.title}” from Memories? The photo will stay in your archive.`)) return;
    updateRecord(memory.id, { isMemory: false });
    notify('Removed from Memories. The photo is still in your archive.');
  }

  function deleteSelected() {
    if (!selectedIds.length) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected photo${selectedIds.length === 1 ? '' : 's'}?`)) return;
    const removed = new Set(selectedIds);
    setRecords((current) => current.filter((record) => !removed.has(record.id)));
    setSelectedIds([]);
    setShowSelect(false);
    notify('Selected photos deleted.');
  }

  function favoriteSelected() {
    const selectedSet = new Set(selectedIds);
    setRecords((current) => current.map((record) => selectedSet.has(record.id) ? { ...record, favorite: true } : record));
    setSelectedIds([]);
    setShowSelect(false);
    notify('Selected photos added to favourites.');
  }

  function restoreRecord(record) {
    updateRecord(record.id, { lastCaredAt: Date.now(), lastViewedAt: Date.now() });
    setOpenedAt(Date.now());
    setHeat(0);
    notify('Photo restored to full clarity.');
  }

  function createAlbum() {
    const name = window.prompt('Name your new album:');
    if (!name || !name.trim()) return;
    const clean = name.trim().slice(0, 36);
    if (albums.some((album) => album.name.toLowerCase() === clean.toLowerCase())) {
      notify('An album with that name already exists.');
      return;
    }
    // An empty album is represented by a small album marker record.
    setRecords((current) => [{ id: id(), kind: 'album-marker', title: clean, album: clean, createdAt: Date.now() }, ...current]);
    notify(`Album “${clean}” created. Add photos by changing their album in photo details.`);
  }

  function exportBackup() {
    const payload = { app: 'SEREIN Photo Archive', version: 3, exportedAt: new Date().toISOString(), records };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'serein-photo-archive-backup.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    notify('Archive backup exported.');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => notify('The backup could not be opened.');
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const incoming = Array.isArray(parsed) ? parsed : parsed.records;
        if (!Array.isArray(incoming) || !incoming.every((record) => record && typeof record.id === 'string')) throw new Error('Invalid backup');
        setRecords(incoming);
        setActiveTab('photos');
        setActiveAlbum('');
        setSelectedIds([]);
        notify(`${incoming.length} archive items imported.`);
      } catch { notify('This is not a valid SEREIN archive backup.'); }
      if (importInputRef.current) importInputRef.current.value = '';
    };
    reader.readAsText(file);
  }

  function changeSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function toggleSelected(recordId) {
    setSelectedIds((current) => current.includes(recordId) ? current.filter((value) => value !== recordId) : [...current, recordId]);
  }

  const pageTitle = activeTab === 'photos' ? 'Your photo archive.' : activeTab === 'albums' ? 'Collections, kept close.' : activeTab === 'favorites' ? 'Your favourites.' : activeTab === 'memories' ? 'Memories that stay.' : 'Photos needing care.';
  const pageSubtitle = activeTab === 'photos' ? 'All the little moments, in one beautiful place.' : activeTab === 'albums' ? 'Give your photographs a place of their own.' : activeTab === 'favorites' ? 'The photographs you want to find again.' : activeTab === 'memories' ? 'Photos, notes and stories worth keeping.' : 'A little attention brings colour back.';

  return (
    <div className="app-shell" onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (event.target === event.currentTarget) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); uploadFiles(event.dataTransfer.files); }}>
      <aside className="sidebar">
        <button className="brand" onClick={() => { setActiveTab('photos'); setActiveAlbum(''); }} aria-label="Serein home">
          <span className="brand-symbol">s<span>.</span></span>
          <span><b>SEREIN</b><small>PHOTO & MEMORY CLUB</small></span>
        </button>
        <div className="side-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={activeTab === 'photos' ? 'active' : ''} onClick={() => { setActiveTab('photos'); setActiveAlbum(''); }}><span className="nav-icon">▦</span> Photos <b>{photoRecords.length}</b></button>
          <button className={activeTab === 'albums' ? 'active' : ''} onClick={() => setActiveTab('albums')}><span className="nav-icon">▤</span> Albums <b>{albums.length}</b></button>
          <button className={activeTab === 'favorites' ? 'active' : ''} onClick={() => setActiveTab('favorites')}><span className="nav-icon">♡</span> Favourites <b>{favoritesCount}</b></button>
          <button className={activeTab === 'memories' ? 'active' : ''} onClick={() => setActiveTab('memories')}><span className="nav-icon">✳</span> Memories <b>{memoryRecords.length}</b></button>
        </nav>
        <div className="side-label second-label">KEEP THEM FRESH</div>
        <nav className="side-nav">
          <button className={activeTab === 'care' ? 'active' : ''} onClick={() => setActiveTab('care')}><span className="nav-icon">✧</span> Care studio <b>{needsCare}</b></button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-memory-card">
          <div className="tiny-spark">✦</div>
          <span className="sidebar-card-kicker">A LITTLE REMINDER</span>
          <p>Some moments are worth looking at twice.</p>
          <button onClick={openMemoryForm}>Write a memory <span>↗</span></button>
        </div>
        <div className="sidebar-bottom"><span className="online-dot" /> PRIVATE ON THIS DEVICE</div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">SEREIN <span>/</span> {activeTab.toUpperCase()}</div>
          <div className="topbar-actions">
            <label className="search-box"><span>⌕</span><input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search photos, places, memories..." /><kbd>⌘ K</kbd></label>
            <button className="icon-button settings-button" onClick={() => setSettingsOpen(true)} aria-label="Open settings">⚙</button>
            <button className="upload-button" onClick={() => fileInputRef.current?.click()}><span>＋</span> Add photos</button>
            <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/*" multiple onChange={(event) => uploadFiles(event.target.files)} />
          </div>
        </header>

        <div className="content-area">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR PERSONAL COLLECTION</div>
              <h1>{activeTab === 'photos' ? <>Your photo <em>archive.</em></> : pageTitle}</h1>
              <p>{pageSubtitle}</p>
            </div>
            <div className="welcome-actions">
              <button className="outline-button" onClick={openMemoryForm}>✳ <span>Write a memory</span></button>
              <button className="primary-button" onClick={() => fileInputRef.current?.click()}>＋ Upload photos</button>
            </div>
          </section>

          {activeTab === 'photos' && (
            <section className="hero-panel">
              <div className="hero-copy">
                <div className="hero-kicker">YOUR COLLECTION, AT A GLANCE <span>✦</span></div>
                <h2>Keep the moments.<br /><i>Keep the feeling.</i></h2>
                <p>A home for photographs, notes and the stories behind them.</p>
                <button onClick={openMemoryForm}>Add a little story <span>↗</span></button>
              </div>
              <div className="hero-collage" aria-label="A preview of your photo collection">
                {photoRecords.slice(0, 3).map((record, index) => <button key={record.id} className={`collage-image collage-${index + 1}`} onClick={() => openPhoto(record)}><img src={record.photo} alt={record.title} /></button>)}
                {photoRecords.length === 0 && <div className="collage-empty">Your next favourite<br />moment goes here.</div>}
                <div className="collage-note"><span>✦</span> LITTLE THINGS, BIG FEELINGS</div>
              </div>
            </section>
          )}

          <section className="stats-row">
            <div className="stat-card"><div className="stat-icon coral">▧</div><div><span>PHOTOS SAVED</span><strong>{photoRecords.length.toLocaleString()}</strong><small>in your collection</small></div></div>
            <div className="stat-card"><div className="stat-icon lilac">♡</div><div><span>FAVOURITES</span><strong>{favoritesCount.toLocaleString()}</strong><small>moments to revisit</small></div></div>
            <div className="stat-card"><div className="stat-icon mint">✳</div><div><span>AVERAGE CLARITY</span><strong>{avgClarity}<i>%</i></strong><small>{needsCare ? `${needsCare} could use a little care` : 'looking lovely'}</small></div></div>
            <div className="stat-card stat-memory"><div className="stat-icon yellow">✧</div><div><span>MEMORY NOTES</span><strong>{memoryRecords.length.toLocaleString()}</strong><small>stories collected</small></div></div>
          </section>

          {activeTab === 'photos' && dailyMemory && (
            <section className="memory-nudge">
              <div className="nudge-icon">✳</div><div className="nudge-copy"><span>A MEMORY TO REVISIT</span><b>{dailyMemory.title}</b><small>{dailyMemory.note}</small></div>
              <button onClick={() => { setActiveTab('memories'); }}>Open memories <span>↗</span></button>
              <button className="nudge-skip" onClick={() => setDailyIndex((value) => value + 1)} aria-label="Choose another memory">↻</button>
            </section>
          )}

          {activeTab === 'albums' ? (
            <section className="album-section">
              <div className="section-heading"><div><span className="section-kicker">YOUR COLLECTIONS</span><h2>Albums <em>& collections</em></h2></div><button className="primary-button" onClick={createAlbum}>＋ New album</button></div>
              <div className="album-grid">
                {albums.map((album, index) => {
                  const covers = photoRecords.filter((record) => (record.album || 'Unsorted') === album.name).slice(0, 4);
                  return <button key={album.name} className={`album-card album-color-${index % 4}`} onClick={() => { setActiveAlbum(album.name); setPhotoFilter('all'); setActiveTab('photos'); }}>
                    <div className="album-cover">{covers.slice(0, 3).map((record, coverIndex) => <img key={record.id} src={record.photo} className={`album-cover-${coverIndex}`} alt="" />)}{!covers.length && <span>✳</span>}</div>
                    <div className="album-card-info"><div><b>{album.name}</b><small>{album.count} {album.count === 1 ? 'photo' : 'photos'}</small></div><span>↗</span></div>
                  </button>;
                })}
                <button className="new-album-card" onClick={createAlbum}><span>＋</span><b>Create an album</b><small>Group your favourite moments</small></button>
              </div>
            </section>
          ) : activeTab === 'memories' ? (
            <section className="memory-section">
              <div className="section-heading"><div><span className="section-kicker">NOTES FROM YOUR LIFE</span><h2>Little stories, <em>kept safe.</em></h2></div><button className="primary-button" onClick={openMemoryForm}>＋ Write a memory</button></div>
              {visibleMemories.length ? <div className="memory-grid">{visibleMemories.map((memory) => <article key={memory.id} className="memory-card">
                {memory.photo ? <button className="memory-card-photo" onClick={() => openPhoto(memory)}><img src={memory.photo} alt={memory.title} /></button> : <div className="memory-card-quote">“</div>}
                <div className="memory-card-content"><span className="memory-date">{formatDate(memory.date)} {memory.location ? `· ${memory.location}` : ''}</span><h3>{memory.title}</h3><p>{memory.note}</p><div className="memory-card-bottom"><span>{memory.mood || 'A memory'}</span><div><button onClick={() => editMemory(memory)}>Edit</button><button onClick={() => removeMemoryEntry(memory)}>Remove</button></div></div></div>
              </article>)}</div> : <div className="empty-state"><div className="empty-symbol">✳</div><h3>Your stories start here.</h3><p>Write a note about a moment you never want to lose.</p><button className="primary-button" onClick={openMemoryForm}>Write your first memory</button></div>}
            </section>
          ) : (
            <section className="gallery-section">
              <div className="gallery-heading">
                <div><span className="section-kicker">{activeTab === 'care' ? 'RESTORATION WORKLIST' : activeTab === 'favorites' ? 'YOUR PERSONAL HIGHLIGHTS' : activeAlbum ? `ALBUM / ${activeAlbum.toUpperCase()}` : 'THE PHOTO LIBRARY'}</span><h2>{activeTab === 'care' ? 'A little care goes a long way.' : activeTab === 'favorites' ? 'The ones you love most.' : activeAlbum || 'All your photographs'}</h2></div>
                <div className="gallery-tools">
                  <button className={`select-mode ${showSelect ? 'selected' : ''}`} onClick={() => { setShowSelect((value) => !value); setSelectedIds([]); }}>{showSelect ? 'Cancel selection' : 'Select photos'}</button>
                  <label className="sort-select"><span>Sort by</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Name A–Z</option><option value="viewed">Recently viewed</option><option value="fading">Fading fastest</option></select></label>
                </div>
              </div>

              {activeTab === 'photos' && <div className="filter-tabs"><button className={photoFilter === 'all' ? 'active' : ''} onClick={() => { setPhotoFilter('all'); setActiveAlbum(''); }}>All photos <span>{photoRecords.length}</span></button><button className={photoFilter === 'recent' ? 'active' : ''} onClick={() => { setPhotoFilter('recent'); setActiveAlbum(''); }}>Recently added</button><button className={photoFilter === 'fading' ? 'active' : ''} onClick={() => { setPhotoFilter('fading'); setActiveAlbum(''); }}>Fading <span>{needsCare}</span></button></div>}

              {showSelect && selectedIds.length > 0 && <div className="bulk-bar"><b>{selectedIds.length} selected</b><button onClick={favoriteSelected}>♡ Add to favourites</button><button className="bulk-delete" onClick={deleteSelected}>Delete selected</button></div>}

              {visiblePhotos.length ? <div className="photo-grid">{visiblePhotos.map((record) => {
                const clarity = clarityFor(record, now, settings);
                return <article className={`photo-card ${selectedIds.includes(record.id) ? 'chosen' : ''}`} key={record.id}>
                  <div className="photo-card-image" onClick={() => showSelect ? toggleSelected(record.id) : openPhoto(record)} role="button" tabIndex="0" onKeyDown={(event) => { if (event.key === 'Enter') showSelect ? toggleSelected(record.id) : openPhoto(record); }}>
                    <img src={record.photo} alt={record.title || 'Saved photograph'} loading="lazy" style={{ filter: buildPhotoFilter(clarity, false, record) }} />
                    <div className="photo-overlay" />
                    <div className="photo-card-top"><span className="photo-date-pill">{formatDate(record.date, { day: 'numeric', month: 'short' })}</span><button className={`favorite-button ${record.favorite ? 'is-favorite' : ''}`} onClick={(event) => { event.stopPropagation(); toggleFavorite(record); }} aria-label={record.favorite ? 'Remove from favourites' : 'Add to favourites'}>{record.favorite ? '♥' : '♡'}</button></div>
                    {showSelect && <span className={`select-check ${selectedIds.includes(record.id) ? 'checked' : ''}`}>{selectedIds.includes(record.id) ? '✓' : ''}</span>}
                    {clarity < 92 && <span className="condition-pill">{Math.round(clarity)}% clarity</span>}
                    <div className="photo-card-caption"><b>{record.title}</b><span>{record.location || record.album || 'Personal collection'}</span></div>
                  </div>
                  <div className="photo-card-footer"><span>{record.album || 'Unsorted'}</span><button onClick={() => openPhoto(record)}>View photo ↗</button></div>
                </article>;
              })}</div> : <div className="empty-state"><div className="empty-symbol">▧</div><h3>{search ? 'No matching photographs.' : activeTab === 'favorites' ? 'No favourites yet.' : activeTab === 'care' ? 'Your photos are looking fresh.' : 'Your gallery is waiting.'}</h3><p>{search ? 'Try a different title, place or album.' : 'Upload a few photographs to start building your personal collection.'}</p><button className="primary-button" onClick={() => fileInputRef.current?.click()}>＋ Add your first photos</button></div>}
            </section>
          )}

          <footer className="page-footer"><span>© SEREIN — PHOTO & MEMORY CLUB</span><span><i /> PRIVATE STORAGE · YOUR BROWSER ONLY</span><div><button onClick={exportBackup}>Export backup ↓</button><button onClick={() => importInputRef.current?.click()}>Import backup ↑</button><input ref={importInputRef} className="visually-hidden" type="file" accept="application/json" onChange={(event) => importBackup(event.target.files?.[0])} /></div></footer>
        </div>
      </main>

      {dragging && <div className="drop-overlay"><div><span>＋</span><h2>Drop your photos here</h2><p>They will be added to your SEREIN archive.</p></div></div>}
      {uploading && <div className="upload-progress"><span className="spinner" /> Adding photos to your archive…</div>}

      {formOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}>
        <section className="form-modal"><div className="modal-heading"><div><span className="section-kicker">A MOMENT WORTH KEEPING</span><h2>{editingMemoryId ? <>Edit a <em>memory.</em></> : <>Write a <em>memory.</em></>}</h2></div><button className="modal-close" onClick={() => setFormOpen(false)} aria-label="Close">×</button></div>
          <form onSubmit={saveMemory}>
            <label className="form-field"><span>MEMORY TITLE</span><input required maxLength={80} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Give this moment a name" /></label>
            <div className="form-two"><label className="form-field"><span>DATE</span><input type="date" value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} /></label><label className="form-field"><span>PLACE</span><input maxLength={70} value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} placeholder="Where were you?" /></label></div>
            <div className="form-two"><label className="form-field"><span>MOOD</span><select value={form.mood} onChange={(event) => setForm((current) => ({ ...current, mood: event.target.value }))}><option>Warm</option><option>Peaceful</option><option>Joyful</option><option>Dreamy</option><option>Bittersweet</option><option>Free</option></select></label><label className="form-field"><span>ATTACH A PHOTO</span><select value={form.attachedPhotoId} onChange={(event) => setForm((current) => ({ ...current, attachedPhotoId: event.target.value }))}><option value="">No photo attached</option>{photoRecords.map((record) => <option key={record.id} value={record.id}>{record.title}</option>)}</select></label></div>
            <label className="form-field"><span>YOUR STORY</span><textarea required rows="5" maxLength={1400} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder="What happened? How did it feel? Write it down before the little details fade…" /></label>
            <div className="form-footer"><span>✳ Saved privately on this device</span><button className="primary-button" type="submit">{editingMemoryId ? 'Update memory' : 'Save memory'} <span>↗</span></button></div>
          </form>
        </section>
      </div>}

      {settingsOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}>
        <section className="settings-modal"><div className="modal-heading"><div><span className="section-kicker">PHOTO CARE PREFERENCES</span><h2>Set your <em>ageing pace.</em></h2></div><button className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Close">×</button></div>
          <p className="settings-intro">The fading effect is only a visual layer. Your original image file is never changed.</p>
          <div className="setting-row"><div><b>Time scale</b><span>How quickly time passes in your archive</span></div><strong>{settings.timeScale.toFixed(1)}×</strong><input type="range" min="0.5" max="8" step="0.5" value={settings.timeScale} onChange={(event) => changeSetting('timeScale', Number(event.target.value))} /></div>
          <div className="setting-row"><div><b>Fade interval</b><span>Days until a photo loses 20% clarity</span></div><strong>{settings.decayIntervalDays} days</strong><input type="range" min="7" max="120" step="1" value={settings.decayIntervalDays} onChange={(event) => changeSetting('decayIntervalDays', Number(event.target.value))} /></div>
          <div className="setting-row"><div><b>Fading intensity</b><span>Strength of colour and contrast loss</span></div><strong>{settings.decayRate.toFixed(1)}×</strong><input type="range" min="0.3" max="3" step="0.1" value={settings.decayRate} onChange={(event) => changeSetting('decayRate', Number(event.target.value))} /></div>
          <div className="settings-note"><span>i</span><p>Use Restore to refresh a photograph’s care date and return its display to full colour.</p></div>
          <button className="primary-button settings-done" onClick={() => setSettingsOpen(false)}>Save preferences <span>↗</span></button>
        </section>
      </div>}

      {selected && <div className="lightbox-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeLightbox(); }}>
        <section className="lightbox">
          <header className="lightbox-header"><div><span className="lightbox-mark">S.</span><span><b>{selected.title}</b><small>{formatDate(selected.date)} {selected.location ? `· ${selected.location}` : ''}</small></span></div><div className="lightbox-header-actions"><button onClick={() => changeSelected(-1)} aria-label="Previous photo">←</button><button onClick={() => changeSelected(1)} aria-label="Next photo">→</button><button className="close-lightbox" onClick={closeLightbox} aria-label="Close">×</button></div></header>
          <div className="lightbox-body">
            <div className="photo-stage-wrap">
              <div className={`photo-stage ${heat > 0.2 ? 'warming' : ''}`} ref={stageRef} style={{ '--heat': heat }}>
                {selected.photo ? <img src={selected.photo} alt={selected.title} style={{ filter: buildPhotoFilter(clarityFor(selected, now, settings), compareOriginal, selected), transform: `scale(${zoom}) rotate(${rotation}deg)` }} /> : <div className="no-photo-stage">✳<span>TEXT MEMORY</span></div>}
                <div className="stage-burn" style={{ opacity: heat * 0.8 }} />
                {compareOriginal && <span className="original-badge">ORIGINAL · 100%</span>}
              </div>
              <div className="stage-toolbar"><div><button onClick={() => setZoom((value) => Math.max(0.7, Math.round((value - 0.1) * 10) / 10))}>−</button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom((value) => Math.min(2.4, Math.round((value + 0.1) * 10) / 10))}>＋</button></div><div><button onClick={() => setRotation((value) => value - 90)} title="Rotate left">↶</button><button onClick={() => setRotation((value) => value + 90)} title="Rotate right">↷</button><button onClick={() => { if (stageRef.current?.requestFullscreen) stageRef.current.requestFullscreen(); }} title="Fullscreen">⛶</button></div><div><button className={compareOriginal ? 'tool-active' : ''} onClick={() => setCompareOriginal((value) => !value)}>{compareOriginal ? 'Show aged' : 'Original'}</button><button className={slideshow ? 'tool-active' : ''} onClick={() => setSlideshow((value) => !value)}>{slideshow ? 'Ⅱ Pause' : '▶ Slideshow'}</button></div></div>
              <div className="stage-condition"><span>DISPLAY CLARITY <b>{compareOriginal ? 100 : Math.round(clarityFor(selected, now, settings))}%</b></span><div><i style={{ width: `${compareOriginal ? 100 : clarityFor(selected, now, settings)}%` }} /></div><span className="projector-state"><i /> PROJECTOR WARMTH {Math.round(heat * 100)}%</span></div>
            </div>
            <aside className="photo-editor">
              <div className="editor-heading"><span>PHOTO DETAILS</span><button onClick={() => toggleFavorite(selected)} className={selected.favorite ? 'is-favorite' : ''}>{selected.favorite ? '♥' : '♡'}</button></div>
              <label className="edit-field"><span>PHOTO TITLE</span><input value={selected.title || ''} onChange={(event) => updateRecord(selected.id, { title: event.target.value })} /></label>
              <div className="edit-two"><label className="edit-field"><span>DATE</span><input type="date" value={selected.date || ''} onChange={(event) => updateRecord(selected.id, { date: event.target.value })} /></label><label className="edit-field"><span>MOOD</span><select value={selected.mood || 'Warm'} onChange={(event) => updateRecord(selected.id, { mood: event.target.value })}><option>Warm</option><option>Peaceful</option><option>Joyful</option><option>Dreamy</option><option>Bittersweet</option><option>Free</option></select></label></div>
              <label className="edit-field"><span>LOCATION</span><input value={selected.location || ''} onChange={(event) => updateRecord(selected.id, { location: event.target.value })} placeholder="Add a place" /></label>
              <label className="edit-field"><span>ALBUM</span><input list="album-options" value={selected.album || 'Unsorted'} onChange={(event) => updateRecord(selected.id, { album: event.target.value })} placeholder="Unsorted" /><datalist id="album-options">{albums.map((album) => <option key={album.name} value={album.name} />)}</datalist></label>
              <label className="edit-field"><span>MEMORY / CAPTION</span><textarea rows="4" value={selected.note || ''} onChange={(event) => updateRecord(selected.id, { note: event.target.value })} placeholder="Add a story behind this photo..." /></label>
              <label className="edit-field"><span>KEYWORDS · COMMA SEPARATED</span><input value={(selected.tags || []).join(', ')} onChange={(event) => updateRecord(selected.id, { tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean) })} placeholder="family, summer, weekend" /></label>
              {selected.kind !== 'memory' && <label className="memory-toggle"><input type="checkbox" checked={Boolean(selected.isMemory)} onChange={(event) => updateRecord(selected.id, { isMemory: event.target.checked })} /><span>Show this in Memories</span></label>}
              <div className="adjustment-panel"><div className="adjustment-heading"><span>QUICK PHOTO ADJUSTMENTS</span><button onClick={() => updateRecord(selected.id, { brightness: 100, saturation: 100, warmth: 0 })}>Reset</button></div><label><span>Brightness</span><input type="range" min="70" max="130" value={selected.brightness ?? 100} onChange={(event) => updateRecord(selected.id, { brightness: Number(event.target.value) })} /></label><label><span>Colour</span><input type="range" min="0" max="160" value={selected.saturation ?? 100} onChange={(event) => updateRecord(selected.id, { saturation: Number(event.target.value) })} /></label><label><span>Warmth</span><input type="range" min="0" max="100" value={selected.warmth ?? 0} onChange={(event) => updateRecord(selected.id, { warmth: Number(event.target.value) })} /></label></div>
              <div className="editor-condition"><div><span>CONDITION</span><b>{Math.round(clarityFor(selected, now, settings))}%</b></div><button onClick={() => restoreRecord(selected)}>✧ Restore photo</button></div>
              <div className="editor-actions">{selected.photo ? <button onClick={() => makeDownload(selected.photo, selected.title)}>↓ Download</button> : <span /> }<button className="danger-link" onClick={() => deleteRecord(selected.id)}>Delete item</button></div>
              <p className="burn-caption">A warm edge slowly appears while this photo stays open. Close the viewer to stop the projector effect.</p>
            </aside>
          </div>
        </section>
      </div>}

      {toast && <div className="toast"><span>✓</span>{toast}</div>}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
