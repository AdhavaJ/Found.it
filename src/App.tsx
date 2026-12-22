import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, FlatList, TextInput, Image, Share,
  StyleSheet, RefreshControl,
} from 'react-native';
import { NavigationContainer, DarkTheme, NavigatorScreenParams, useFocusEffect } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { House, Search, MapPin, CalendarDays, Package, ArrowUpRight, Share2, RefreshCw, FilePenLine, UserRound, List } from 'lucide-react-native';
import { errorMessage, imageUri, Item } from './api';
import { FeedSource, getItem, listItems } from './items';
import { theme } from './theme';
import DraftScreen from './DraftScreen';
import { AccountIntegration, AccountScreen } from './AccountScreen';
import { MyPostsScreen, ProfileScreen } from './WorkspaceScreens';
import { publishItem } from './postRepository';
import { firebaseFeedEnabled } from './firebase';

const AccountContext = createContext<AccountIntegration | undefined>(undefined);

type StackParams = { Feed: undefined; Detail: { id: string; source: FeedSource }; Compose: undefined };
type Tabs = { Home: NavigatorScreenParams<StackParams>; Browse: NavigatorScreenParams<StackParams>; Draft: NavigatorScreenParams<StackParams>; 'My Posts': undefined; Account: undefined };
const Stack = createNativeStackNavigator<StackParams>();
const Tab = createBottomTabNavigator<Tabs>();
const categories = ['All', 'Electronics', 'ID/Cards', 'Clothing', 'Accessories', 'Books', 'Other'];
const statuses = ['All', 'lost', 'found', 'resolved'];
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function Badge({ status }: { status: Item['status'] }) {
  const color = theme.colors[status];
  return <View style={[s.badge, { borderColor: color }]}><Text style={[s.caption, { color }]}>{status.toUpperCase()}</Text></View>;
}

function Card({ item, onPress }: { item: Item; onPress: () => void }) {
  const uri = imageUri(item.imageUrl);
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.card}>
    {uri ? <Image source={{ uri }} style={s.photo} /> : <View style={s.photoFallback}><Package color={theme.colors.mint} size={36} /></View>}
    <View style={s.cardBody}>
      <View style={s.row}><Text style={s.eyebrow}>{item.category.toUpperCase()}</Text><Badge status={item.status} /></View>
      <Text style={s.cardTitle}>{item.title}</Text>
      <Text style={s.muted} numberOfLines={2}>{item.description}</Text>
      <View style={s.inline}><MapPin color={theme.colors.muted} size={16}/><Text style={s.muted}>{item.location}</Text></View>
    </View>
  </Pressable>;
}

function Skeleton() {
  return <View accessibilityLabel="Loading listings" style={s.card}>
    <View style={s.photoFallback}/><View style={s.cardBody}>
      <View style={s.skeletonLine}/><View style={[s.skeletonLine, s.short]}/>
    </View>
  </View>;
}

function Empty({ error, retry }: { error?: string; retry?: () => void }) {
  return <View style={s.empty}>
    <Search color={theme.colors.mint} size={28}/>
    <Text style={s.cardTitle}>{error ? 'Could not load the board' : 'Nothing here just yet'}</Text>
    <Text style={s.muted}>{error || 'Try another search, or check back for new campus posts.'}</Text>
    {retry && <Pressable accessibilityRole="button" style={s.action} onPress={retry}><RefreshCw size={18} color={theme.colors.ink}/><Text style={s.actionText}>Try again</Text></Pressable>}
  </View>;
}

function useFeed(search: string, category: string, status: string) {
  const [items, setItems] = useState<Item[]>([]);
  const [source, setSource] = useState<FeedSource>('api');
  const [firebaseUnavailable, setFirebaseUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => { setRefreshing(true); setRevision(v => v + 1); }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listItems({ search: search || undefined, category: category === 'All' ? undefined : category, status: status === 'All' ? undefined : status })
      .then(result => { if (active) { setItems(result.items); setSource(result.source); setFirebaseUnavailable(result.firebaseUnavailable); } })
      .catch(e => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); } });
    return () => { active = false; };
  }, [search, category, status, revision]);
  return { items, source, firebaseUnavailable, loading, refreshing, error, refresh };
}

type FeedProps = NativeStackScreenProps<StackParams, 'Feed'> & { browse?: boolean };
function Feed({ navigation, browse = false }: FeedProps) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [visible, setVisible] = useState(12);
  const feed = useFeed(search, category, status);
  const hasFocused = useRef(false);
  useFocusEffect(useCallback(() => {
    if (hasFocused.current) feed.refresh();
    else hasFocused.current = true;
  }, [feed.refresh]));
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(input.trim()); setVisible(12); }, 350);
    return () => clearTimeout(timer);
  }, [input]);
  const chips = (values: string[], selected: string, change: (v: string) => void) =>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {values.map(v => <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: selected === v }}
        onPress={() => { change(v); setVisible(12); }} style={[s.chip, selected === v && s.chipActive]}>
        <Text style={[s.caption, selected === v && s.activeText]}>{v}</Text>
      </Pressable>)}
    </ScrollView>;
  return <FlatList style={s.screen} contentContainerStyle={s.list}
    data={feed.items.slice(0, visible)} keyExtractor={item => item._id}
    onEndReached={() => setVisible(v => Math.min(v + 12, feed.items.length))} onEndReachedThreshold={0.5}
    refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={feed.refresh} tintColor={theme.colors.mint}/>}
    ListHeaderComponent={<View style={s.header}>
      <Text style={s.eyebrow}>FOUND.IT  /  CAMPUS COMMUNITY</Text>
      <Text style={s.hero}>{browse ? 'Find what’s' : 'Lost something?'}{'\n'}<Text style={s.accent}>{browse ? 'missing.' : 'Found your people.'}</Text></Text>
      <Text style={s.muted}>{browse ? 'Search the community board by item, place or detail.' : 'Connect with your campus community and help little things find their way home.'}</Text>
      {browse ? <>
        <View style={s.search}><Search size={19} color={theme.colors.muted}/><TextInput accessibilityLabel="Search items" value={input} onChangeText={setInput} placeholder="Search items, places, details…" placeholderTextColor={theme.colors.muted} style={s.input}/></View>
        <Text style={s.eyebrow}>CATEGORY</Text>{chips(categories, category, setCategory)}
        <Text style={s.eyebrow}>STATUS</Text>{chips(statuses, status, setStatus)}
      </> : <Pressable accessibilityRole="button" style={s.action} onPress={() => navigation.getParent()?.navigate('Browse')}>
        <Text style={s.actionText}>Explore the board</Text><ArrowUpRight color={theme.colors.ink} size={19}/>
      </Pressable>}
      <Text style={s.sectionTitle}>{browse ? 'Community board' : 'Recently posted'}</Text>
      {feed.firebaseUnavailable && <Text accessibilityLiveRegion="polite" style={s.muted}>Firebase is unavailable. Showing the existing public board.</Text>}
    </View>}
    ListEmptyComponent={feed.loading ? <><Skeleton/><Skeleton/></> : <Empty error={feed.error} retry={feed.error ? feed.refresh : undefined}/>}
    renderItem={({ item }) => <Card item={item} onPress={() => navigation.navigate('Detail', { id: item._id, source: feed.source })}/>}
  />;
}

function Detail({ route }: NativeStackScreenProps<StackParams, 'Detail'>) {
  const [item, setItem] = useState<Item>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setItem(undefined); setError('');
    getItem(route.params.id, route.params.source)
      .then(item => { if (active) setItem(item); })
      .catch(e => { if (active) setError(errorMessage(e)); });
    return () => { active = false; };
  }, [route.params.id, route.params.source, revision]);
  if (!item) return <View style={s.screen}>{error ? <Empty error={error} retry={() => setRevision(v => v + 1)}/> : <Skeleton/>}</View>;
  const uri = imageUri(item.imageUrl);
  return <ScrollView style={s.screen} contentContainerStyle={s.list}>
    {uri ? <Image source={{ uri }} style={s.detailPhoto}/> : <View style={s.photoFallback}><Package size={40} color={theme.colors.mint}/></View>}
    <View style={s.cardBody}>
      <View style={s.row}><Text style={s.eyebrow}>{item.category.toUpperCase()}</Text><Badge status={item.status}/></View>
      <Text style={s.hero}>{item.title}</Text><Text style={s.muted}>{item.description}</Text>
      <View style={s.inline}><MapPin size={18} color={theme.colors.mint}/><Text style={s.text}>{item.location}</Text></View>
      <View style={s.inline}><CalendarDays size={18} color={theme.colors.mint}/><Text style={s.text}>{dateLabel(item.date)}</Text></View>
      <Text style={s.muted}>Posted by {item.postedBy?.name || 'Campus member'}</Text>
      <Pressable accessibilityRole="button" style={s.action} onPress={() => Share.share({ message: item.title + '\nhttps://foundit-campus-lost-and-found-web.vercel.app/items/' + item._id })}>
        <Share2 size={18} color={theme.colors.ink}/><Text style={s.actionText}>Share item</Text>
      </Pressable>
    </View>
  </ScrollView>;
}

function HomeFeed(props: NativeStackScreenProps<StackParams, 'Feed'>) { return <Feed {...props}/>; }
function BrowseFeed(props: NativeStackScreenProps<StackParams, 'Feed'>) { return <Feed {...props} browse/>; }
function HomeStack() { return <Stack.Navigator screenOptions={stackOptions}><Stack.Screen name="Feed" component={HomeFeed} options={{ title: 'Found.it' }}/><Stack.Screen name="Detail" component={Detail} options={{ title: 'Item details' }}/></Stack.Navigator>; }
function BrowseStack() { return <Stack.Navigator screenOptions={stackOptions}><Stack.Screen name="Feed" component={BrowseFeed} options={{ title: 'Browse' }}/><Stack.Screen name="Detail" component={Detail} options={{ title: 'Item details' }}/></Stack.Navigator>; }
function ConnectedDraft({ navigation }: NativeStackScreenProps<StackParams, 'Compose'>) {
  const integration = useContext(AccountContext);
  const account = integration?.account;
  const onPublish = account && firebaseFeedEnabled ? async (draft: Parameters<typeof publishItem>[0]) => {
    await publishItem(draft, { _id: account.id, name: account.name });
    navigation.getParent()?.navigate('Home');
  } : undefined;
  return <DraftScreen onPublish={onPublish}/>;
}
function DraftStack() { return <Stack.Navigator screenOptions={stackOptions} initialRouteName="Compose"><Stack.Screen name="Compose" component={ConnectedDraft} options={{ title: 'Compose' }}/></Stack.Navigator>; }
function AccountTab() {
  const integration = useContext(AccountContext);
  if (integration?.ready && integration.account) {
    return <ProfileScreen key={integration.account.id} accountId={integration.account.id} accountName={integration.account.name} enabled={firebaseFeedEnabled} onLogout={integration.signOut}/>;
  }
  return <AccountScreen integration={integration}/>;
}
function MyPostsTab() {
  const integration = useContext(AccountContext);
  return integration?.ready && integration.account && firebaseFeedEnabled
    ? <MyPostsScreen authorId={integration.account.id}/> : <AccountScreen integration={integration}/>;
}
const stackOptions = { headerStyle: { backgroundColor: theme.colors.surface }, headerTintColor: theme.colors.text, contentStyle: { backgroundColor: theme.colors.background } };
const navTheme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: theme.colors.background, card: theme.colors.surface, primary: theme.colors.mint, text: theme.colors.text, border: theme.colors.border } };

export function AppWithAccount({ accountIntegration }: { accountIntegration?: AccountIntegration }) {
  const showWorkspace = Boolean(accountIntegration?.ready && accountIntegration.account && firebaseFeedEnabled);
  return <AccountContext.Provider value={accountIntegration}><SafeAreaProvider><NavigationContainer theme={navTheme}>
    <StatusBar style="light"/>
    <Tab.Navigator screenOptions={({ route }) => ({
      headerShown: false, tabBarActiveTintColor: theme.colors.mint, tabBarInactiveTintColor: theme.colors.muted,
      tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
      tabBarIcon: ({ color, size }) => route.name === 'Home' ? <House color={color} size={size}/> : route.name === 'Draft' ? <FilePenLine color={color} size={size}/> : route.name === 'Account' ? <UserRound color={color} size={size}/> : route.name === 'My Posts' ? <List color={color} size={size}/> : <Search color={color} size={size}/>,
    })}>
      <Tab.Screen name="Home" component={HomeStack}/>
      <Tab.Screen name="Browse" component={BrowseStack}/>
      <Tab.Screen name="Draft" component={DraftStack}/>
      {showWorkspace && <Tab.Screen name="My Posts" component={MyPostsTab}/>}
      <Tab.Screen name="Account" component={AccountTab}/>
    </Tab.Navigator>
  </NavigationContainer></SafeAreaProvider></AccountContext.Provider>;
}

export default function App() {
  return <AppWithAccount/>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  list: { padding: theme.space.md, paddingBottom: theme.space.xl, gap: theme.space.md },
  header: { gap: theme.space.md, paddingVertical: theme.space.md },
  eyebrow: { color: theme.colors.muted, fontSize: theme.type.caption, fontWeight: '700', letterSpacing: 1.5 },
  hero: { color: theme.colors.text, fontSize: theme.type.hero, fontWeight: '800', letterSpacing: -2 },
  accent: { color: theme.colors.mint },
  muted: { color: theme.colors.muted, fontSize: theme.type.body, lineHeight: 24, flexShrink: 1 },
  text: { color: theme.colors.text, fontSize: theme.type.body },
  sectionTitle: { color: theme.colors.text, fontSize: theme.type.title, fontWeight: '700', marginTop: theme.space.md },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: theme.radius.lg, overflow: 'hidden', ...theme.shadow },
  photo: { width: '100%', height: 170 },
  detailPhoto: { width: '100%', height: 280, borderRadius: theme.radius.lg },
  photoFallback: { height: 140, backgroundColor: theme.colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: theme.space.md, gap: theme.space.sm },
  cardTitle: { color: theme.colors.text, fontSize: 21, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.space.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  badge: { paddingHorizontal: theme.space.sm, paddingVertical: theme.space.xs, borderRadius: theme.radius.pill, borderWidth: 1 },
  caption: { color: theme.colors.muted, fontSize: theme.type.caption, fontWeight: '700' },
  action: { minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.space.sm, backgroundColor: theme.colors.lime, borderRadius: theme.radius.md, paddingHorizontal: theme.space.md },
  actionText: { color: theme.colors.ink, fontWeight: '700', fontSize: theme.type.body },
  empty: { padding: theme.space.xl, gap: theme.space.md, alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, paddingHorizontal: theme.space.md },
  input: { flex: 1, color: theme.colors.text, fontSize: theme.type.body, minHeight: 48 },
  chips: { gap: theme.space.sm, paddingVertical: theme.space.xs },
  chip: { minHeight: 44, paddingHorizontal: theme.space.md, justifyContent: 'center', borderRadius: theme.radius.pill, borderColor: theme.colors.border, borderWidth: 1 },
  chipActive: { backgroundColor: theme.colors.mint, borderColor: theme.colors.mint },
  activeText: { color: theme.colors.ink },
  skeletonLine: { height: 15, borderRadius: theme.radius.sm, backgroundColor: theme.colors.surfaceRaised },
  short: { width: '55%' },
});
