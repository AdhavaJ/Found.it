import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteItem, editItem, listMyItems, OwnedItem, resolveItem } from './postRepository';
import { getProfile, Profile, saveProfile } from './profileRepository';
import { draftCategories, Draft } from './draftStore';
import { theme } from './theme';

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button, disabled && s.disabled]}><Text style={s.buttonText}>{label}</Text></Pressable>;
}

export function MyPostsScreen({ authorId }: { authorId: string }) {
  const [items, setItems] = useState<OwnedItem[]>([]);
  const [editing, setEditing] = useState<OwnedItem>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    setBusy(true); setError('');
    try { setItems(await listMyItems(authorId)); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }, [authorId]);
  useEffect(() => { void reload(); }, [reload]);
  async function change(action: () => Promise<void>) {
    setBusy(true); setError('');
    try { await action(); setEditing(undefined); await reload(); }
    catch (e) { setError(message(e)); setBusy(false); }
  }
  function saveEdit() {
    if (!editing) return;
    if (editing.title.trim().length < 3 || editing.description.trim().length < 10 || !editing.location.trim()) {
      setError('Add a title, description and location before saving.'); return;
    }
    const fields: Omit<Draft, 'photoUri' | 'status'> = {
      title: editing.title.trim(), description: editing.description.trim(), location: editing.location.trim(),
      category: editing.category as Draft['category'], date: editing.date,
    };
    void change(() => editItem(editing._id, fields));
  }
  return <ScrollView contentContainerStyle={s.content} style={s.screen} keyboardShouldPersistTaps="handled">
    <Text style={s.title}>My Posts</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {editing ? <View style={s.panel}>
      <Text style={s.label}>Edit post</Text>
      {(['title', 'description', 'location', 'date'] as const).map(key => <View key={key}>
        <Text style={s.label}>{key}</Text>
        <TextInput style={s.input} value={editing[key]} onChangeText={value => setEditing({ ...editing, [key]: value })} multiline={key === 'description'}/>
      </View>)}
      <Text style={s.label}>Category</Text>
      <View style={s.row}>{draftCategories.map(category => <Action key={category} label={(editing.category === category ? '✓ ' : '') + category} onPress={() => setEditing({ ...editing, category })}/>)}</View>
      <Action label="Save changes" disabled={busy} onPress={saveEdit}/>
      <Action label="Cancel" onPress={() => { setEditing(undefined); setError(''); }}/>
    </View> : <>
      <Action label={busy ? 'Loading…' : 'Refresh'} disabled={busy} onPress={() => void reload()}/>
      {!busy && !items.length && !error && <Text style={s.label}>You have no posts yet.</Text>}
      {items.map(item => <View key={item._id} style={s.panel}>
        {!!item.imageUrl && <Image source={{ uri: item.imageUrl }} style={s.image}/>}
        <Text style={s.label}>{item.title} · {item.status}</Text>
        <Text style={s.label}>{item.location}</Text>
        <View style={s.row}>
          <Action label="Edit" disabled={busy} onPress={() => { setEditing(item); setError(''); }}/>
          {item.status !== 'resolved' && <Action label="Resolve" disabled={busy} onPress={() => void change(() => resolveItem(item._id))}/>}
          <Action label="Delete" disabled={busy} onPress={() => Alert.alert('Delete post?', 'This removes the post from the board.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void change(() => deleteItem(item)) },
          ])}/>
        </View>
      </View>)}
    </>}
  </ScrollView>;
}

export function ProfileScreen({ accountId, accountName, enabled, onLogout }: { accountId: string; accountName: string; enabled: boolean; onLogout: () => Promise<void> }) {
  const [profile, setProfile] = useState<Profile>({ name: accountName, campus: '' });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setBusy(true);
    getProfile(accountId).then(p => { if (active && p) setProfile(p); })
      .catch(e => { if (active) setNotice(message(e)); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [accountId, enabled]);
  async function save() {
    if (profile.name.trim().length < 2) { setNotice('Enter a name of at least 2 characters.'); return; }
    setBusy(true); setNotice('');
    try { await saveProfile(accountId, profile); setNotice('Profile saved.'); }
    catch (e) { setNotice(message(e)); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setNotice('');
    try { await onLogout(); }
    catch (e) { setNotice(message(e)); }
    finally { setBusy(false); }
  }
  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.title}>Profile</Text>
    {!enabled && <Text style={s.label}>{accountName} · Profile editing is unavailable until Firebase is ready.</Text>}
    <View style={s.panel}>
      <Text style={s.label}>Name</Text><TextInput style={s.input} editable={enabled} value={profile.name} maxLength={80} onChangeText={name => setProfile({ ...profile, name })}/>
      <Text style={s.label}>Campus</Text><TextInput style={s.input} editable={enabled} value={profile.campus} maxLength={120} onChangeText={campus => setProfile({ ...profile, campus })}/>
      <Action label="Save profile" disabled={busy || !enabled} onPress={() => void save()}/>
    </View>
    {!!notice && <Text accessibilityLiveRegion="polite" style={s.label}>{notice}</Text>}
    <Action label="Sign out" disabled={busy} onPress={() => void logout()}/>
  </ScrollView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.space.md, gap: theme.space.md, paddingBottom: theme.space.xl },
  title: { color: theme.colors.text, fontSize: theme.type.hero, fontWeight: '800' },
  panel: { padding: theme.space.md, gap: theme.space.sm, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  label: { color: theme.colors.text, fontSize: theme.type.body },
  input: { color: theme.colors.text, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: 12, minHeight: 44 },
  button: { backgroundColor: theme.colors.mint, borderRadius: theme.radius.pill, minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: theme.colors.ink, fontWeight: '700' }, disabled: { opacity: 0.5 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  image: { width: '100%', height: 150, borderRadius: theme.radius.md },
  error: { color: theme.colors.coral },
});
