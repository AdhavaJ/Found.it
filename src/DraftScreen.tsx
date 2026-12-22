import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Image, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { ImagePlus, Trash2, Check } from 'lucide-react-native';
import { clearDraft, Draft, draftCategories, loadDraft, saveDraft } from './draftStore';
import { DraftFieldErrors, validateDraft } from './draftValidation';
import { theme } from './theme';

function today() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function emptyDraft(): Draft {
  return { title: '', description: '', category: 'Other', status: 'lost', location: '', date: today() };
}

export default function DraftScreen({ onPublish }: { onPublish?: (draft: Draft) => Promise<void> }) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<DraftFieldErrors>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [publishing, setPublishing] = useState(false);
  useEffect(() => {
    try {
      const saved = loadDraft();
      if (saved) { setDraft(saved); setHasSaved(true); }
    } catch { setError('The saved draft could not be read.'); }
  }, []);
  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setFieldErrors(current => {
      const next = { ...current };
      if (key === 'title' || key === 'description' || key === 'location' || key === 'date') {
        delete next[key as keyof DraftFieldErrors];
      }
      return next;
    });
    setMessage(''); setError(''); setConfirmClear(false);
  }
  async function pickPhoto() {
    setError(''); setMessage('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled) return;
      const image = result.assets[0];
      if (image.fileSize && image.fileSize > 5 * 1024 * 1024) {
        setError('Choose a photo smaller than 5 MB.');
        return;
      }
      update('photoUri', image.uri);
    } catch { setError('Could not open the photo library. Please try again.'); }
  }
  function save() {
    setError(''); setMessage('');
    const errors = validateDraft(draft, today());
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      setDraft(saveDraft({ ...draft, title: draft.title.trim() }));
      setHasSaved(true); setConfirmClear(false);
      setMessage('Draft saved on this device.');
      void Haptics.selectionAsync().catch(() => {});
    } catch { setError('Could not save the draft on this device. Please try again.'); }
  }
  function removeDraft() {
    try {
      clearDraft(); setDraft(emptyDraft()); setHasSaved(false); setConfirmClear(false);
      setError(''); setFieldErrors({}); setMessage('Draft cleared.');
    } catch { setError('Could not clear the saved draft. Please try again.'); }
  }
  async function publish() {
    if (!onPublish) return;
    setError(''); setMessage('');
    const errors = validateDraft(draft, today());
    if (!draft.description.trim()) errors.description = 'Add a description before publishing.';
    if (!draft.location.trim()) errors.location = 'Add a location before publishing.';
    if (!draft.date) errors.date = 'Choose a date before publishing.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setPublishing(true);
    try {
      await onPublish({ ...draft, title: draft.title.trim(), description: draft.description.trim(), location: draft.location.trim() });
      try { clearDraft(); } catch { /* The post has already been published. */ }
      setDraft(emptyDraft()); setHasSaved(false); setMessage('Post published.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not publish the post. Please try again.');
    } finally { setPublishing(false); }
  }
  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.eyebrow}>FOUND.IT / COMPOSE</Text>
      <Text style={s.title}>Prepare a post</Text>
      <Text style={s.muted}>Save a photo and details on this device while preparing your campus post.</Text>
      <View style={s.panel}>
        <Text style={s.label}>Photo</Text>
        {draft.photoUri && <Image source={{ uri: draft.photoUri }} style={s.preview} accessibilityLabel="Selected item photo"/>}
        <View style={s.row}>
          <Pressable accessibilityRole="button" style={s.secondary} onPress={pickPhoto}>
            <ImagePlus size={19} color={theme.colors.mint}/><Text style={s.link}>{draft.photoUri ? 'Replace photo' : 'Choose photo'}</Text>
          </Pressable>
          {draft.photoUri && <Pressable accessibilityRole="button" style={s.secondary} onPress={() => update('photoUri', undefined)}>
            <Trash2 size={18} color={theme.colors.coral}/><Text style={s.link}>Remove</Text>
          </Pressable>}
        </View>
        <Text style={s.label}>Title</Text>
        <TextInput accessibilityLabel="Item title" style={s.input} value={draft.title} onChangeText={v => update('title', v)} placeholder="e.g. Blue water bottle" placeholderTextColor={theme.colors.muted} maxLength={100}/>
        {!!fieldErrors.title && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.title}</Text>}
        <Text style={s.label}>Description</Text>
        <TextInput accessibilityLabel="Item description" style={[s.input, s.multiline]} value={draft.description} onChangeText={v => update('description', v)} placeholder="Describe the item" placeholderTextColor={theme.colors.muted} multiline maxLength={1000}/>
        {!!fieldErrors.description && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.description}</Text>}
        <Text style={s.label}>Category</Text>
        <View style={s.wrap}>{draftCategories.map(category =>
          <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected: draft.category === category }}
            style={[s.chip, draft.category === category && s.selected]} onPress={() => update('category', category)}>
            <Text style={[s.chipText, draft.category === category && s.selectedText]}>{category}</Text>
          </Pressable>)}</View>
        <Text style={s.label}>Status</Text>
        <View style={s.row}>{(['lost', 'found'] as const).map(status =>
          <Pressable key={status} accessibilityRole="button" accessibilityState={{ selected: draft.status === status }}
            style={[s.chip, draft.status === status && s.selected]} onPress={() => update('status', status)}>
            <Text style={[s.chipText, draft.status === status && s.selectedText]}>{status === 'lost' ? 'Lost' : 'Found'}</Text>
          </Pressable>)}</View>
        <Text style={s.label}>Location</Text>
        <TextInput accessibilityLabel="Item location" style={s.input} value={draft.location} onChangeText={v => update('location', v)} placeholder="e.g. Library, second floor" placeholderTextColor={theme.colors.muted} maxLength={160}/>
        {!!fieldErrors.location && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.location}</Text>}
        <Text style={s.label}>Date</Text>
        <TextInput accessibilityLabel="Item date" style={s.input} value={draft.date} onChangeText={v => update('date', v)} placeholder="YYYY-MM-DD" placeholderTextColor={theme.colors.muted} maxLength={10}/>
        {!!fieldErrors.date && <Text accessibilityRole="alert" style={s.error}>{fieldErrors.date}</Text>}
      </View>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={s.success}>{message}</Text>}
      {onPublish && <Pressable accessibilityRole="button" disabled={publishing} style={s.primary} onPress={() => void publish()}>
        <Text style={s.primaryText}>{publishing ? 'Publishing…' : 'Publish post'}</Text>
      </Pressable>}
      <Pressable accessibilityRole="button" style={s.primary} onPress={save}>
        <Check size={19} color={theme.colors.ink}/><Text style={s.primaryText}>Save local draft</Text>
      </Pressable>
      {hasSaved && (confirmClear ? <View style={s.row}>
        <Pressable accessibilityRole="button" style={s.secondary} onPress={removeDraft}><Text style={s.error}>Confirm clear</Text></Pressable>
        <Pressable accessibilityRole="button" style={s.secondary} onPress={() => setConfirmClear(false)}><Text style={s.link}>Cancel</Text></Pressable>
      </View> : <Pressable accessibilityRole="button" style={s.secondary} onPress={() => setConfirmClear(true)}>
        <Trash2 size={18} color={theme.colors.coral}/><Text style={s.link}>Clear saved draft</Text>
      </Pressable>)}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.space.md, paddingBottom: theme.space.xl, gap: theme.space.md },
  eyebrow: { color: theme.colors.muted, fontSize: theme.type.caption, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: theme.colors.text, fontSize: theme.type.hero, fontWeight: '800', letterSpacing: -1.5 },
  muted: { color: theme.colors.muted, fontSize: theme.type.body, lineHeight: 24 },
  panel: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.space.md, gap: theme.space.sm },
  label: { color: theme.colors.text, fontWeight: '700', fontSize: theme.type.body, marginTop: theme.space.sm },
  input: { minHeight: 48, paddingHorizontal: theme.space.md, color: theme.colors.text, fontSize: theme.type.body, backgroundColor: theme.colors.background, borderRadius: theme.radius.md, borderColor: theme.colors.border, borderWidth: 1 },
  multiline: { minHeight: 100, paddingVertical: theme.space.md, textAlignVertical: 'top' },
  preview: { width: '100%', height: 190, borderRadius: theme.radius.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm },
  secondary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingHorizontal: theme.space.sm },
  link: { color: theme.colors.mint, fontWeight: '700' },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.space.md, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.pill },
  selected: { backgroundColor: theme.colors.mint, borderColor: theme.colors.mint },
  chipText: { color: theme.colors.text, fontWeight: '600' },
  selectedText: { color: theme.colors.ink },
  primary: { minHeight: 48, backgroundColor: theme.colors.lime, borderRadius: theme.radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.space.sm },
  primaryText: { color: theme.colors.ink, fontWeight: '700', fontSize: theme.type.body },
  error: { color: theme.colors.error, fontWeight: '600' },
  success: { color: theme.colors.mint, fontWeight: '600' },
});
