import {
  StrictMode,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  ListMusic,
  Library,
  Heart,
  History,
  Settings2,
  Radio,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Ban,
  Copy,
  ExternalLink,
  Check,
  ChevronRight,
  Music2,
  MoreVertical,
  GripVertical,
  Monitor,
  CircleHelp,
} from "lucide-react";
import * as Switch from "@radix-ui/react-switch";
import { Button } from "./components/ui/button";
import { Playback, Cover, Provider, Timeline, artwork, time } from "./Playback";
import { DiscordSettings } from "./DiscordSettings";
import { ShortcutSettings } from "./ShortcutSettings";
import { WindowChrome } from "./WindowChrome";
import { PlaybackHistory, songLink } from "./PlaybackHistory";
import { SongSearch } from "./SongSearch";
import { PlaylistLibrary } from "./PlaylistLibrary";
import {
  key,
  type Snapshot,
  type Command,
  type Track,
  type Settings,
  type OverlayAppearance,
} from "./core/contracts";
import { overlayAppearance, overlayUrl } from "./core/overlays";
import "./styles.css";
import "../public/overlay.css";
import { renderOverlay } from "../public/overlay-renderer.js";
function OverlayPreview({ state, appearance }: { state: Snapshot; appearance: OverlayAppearance }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) renderOverlay(ref.current, { current: state.current, currentLane: state.currentLane, playing: state.playing, appearance }, true, true);
  }, [state, appearance]);
  return <div className="overlay-stage"><div ref={ref} aria-label="Overlay preview" /></div>;
}
const pages = [
  "Queue",
  "Listening",
  "Playlists",
  "Favourites",
  "History",
  "Overlay",
  "Settings",
  "Setup",
  "About",
] as const;
type Page = (typeof pages)[number];
const icons = [
  ListMusic,
  Music2,
  Library,
  Heart,
  History,
  Radio,
  Settings2,
  CircleHelp,
  AudioLines,
];
const steps = [
  "Welcome",
  "Streamer.bot",
  "Action import",
  "YouTube",
  "Spotify",
  "Your music",
  "OBS overlay",
  "Ready to listen",
];
function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="toggle-label">
      <Switch.Root
        aria-label={label}
        checked={checked}
        onCheckedChange={onChange}
        className="switch"
      >
        <Switch.Thumb className="thumb" />
      </Switch.Root>
      {label}
    </label>
  );
}
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function App() {
  const [s, setS] = useState<Snapshot>(),
    [page, setPage] = useState<Page>("Queue"),
    [busy, setBusy] = useState(false),
    [localError, setLocalError] = useState(""),
    [search, setSearch] = useState(""),
    [password, setPassword] = useState(""),
    [apiKey, setApiKey] = useState(""),
    [playlist, setPlaylist] = useState(""),
    [importingPlaylist, setImportingPlaylist] = useState(false),
    [playlistResult, setPlaylistResult] = useState(""),
    [drag, setDrag] = useState<number>();
  const [alternative, setAlternative] = useState<Track | null>(null);
  const alternativePanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!alternative) return;
    alternativePanel.current?.scrollIntoView({ block: "start" });
    alternativePanel.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [alternative]);
  const [queueFilter, setQueueFilter] = useState("All");
  const [rowMenu, setRowMenu] = useState<string | null>(null);
  useEffect(() => {
    const close = (e: Event) => { if (e instanceof KeyboardEvent) { if (e.key === "Escape") setRowMenu(null); return; } if (!(e.target instanceof Element) || !e.target.closest(".row-menu")) setRowMenu(null); };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  useEffect(() => setRowMenu(null), [page, search, queueFilter]);
  const [selectedOverlay, setSelectedOverlay] = useState("");
  const [draft, setDraft] = useState<Partial<Settings>>({});
  useEffect(() => {
    let live = true;
    const accept = (state: Snapshot) => {
      if (live) setS(state);
    };
    const unsubscribe = window.encore.subscribe(accept);
    window.encore
      .snapshot()
      .then((state) => {
        accept(state);
        if (!state.settings.setupComplete) setPage("Setup");
      })
      .catch(() =>
        setLocalError("Could not connect to Encore. Restart the application."),
      );
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);
  async function send(c: Command) {
    setBusy(true);
    setLocalError("");
    try {
      await window.encore.command(c);
      return true;
    } catch (e) {
      setLocalError(
        e instanceof Error ? e.message : "Command failed. Please retry.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  const config = (settings: Partial<Settings>) =>
    void send({ type: "settings", settings });
  const open = (target: Extract<Command, { type: "open" }>["target"]) =>
    void send({ type: "open", target });
  if (!s)
    return (
      <main className="loading">
        <AudioLines size={40} />
        <h1>Opening Encore</h1>
        <p role="alert">{localError || "Loading Encore…"}</p>
      </main>
    );
  const settings = { ...s.settings, ...draft };
  const upcomingBase = s.base.filter(track => !s.banned.includes(key(track)));
  const settingsForm = (
    <div className="form-grid">
      <Field
        label="WebSocket port"
        hint="Local Streamer.bot server; default 8080."
      >
        <input
          type="number"
          min="1"
          max="65535"
          value={settings.wsPort}
          onChange={(e) =>
            setDraft({ ...draft, wsPort: Number(e.target.value) })
          }
        />
      </Field>
      <Field
        label="WebSocket password"
        hint="Stored using the operating system when available."
      >
        <input
          type="password"
          autoComplete="off"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <div className="actions">
        <Button
          disabled={busy}
          onClick={async () => {
            if (!(await send({ type: "settings", settings: draft }))) return;
            setDraft({});
            if (!(await send({ type: "secrets", password }))) return;
            setPassword("");
            await send({ type: "connect" });
          }}
        >
          Save & connect
        </Button>
        <span className="muted" role="status">
          {s.streamerbot}
        </span>
      </div>
    </div>
  );
  const youtubeForm = (
    <>
      <p>
        Enable the YouTube Data API v3 in a Google Cloud project. The key finds
        tracks; playback uses YouTube’s visible browser player inside Encore.
      </p>
      <div className="actions">
        <Button variant="secondary" onClick={() => open("google")}>
          Google Cloud <ExternalLink size={14} />
        </Button>
      </div>
      <Field label="YouTube API key" hint={s.youtubeConfigured
        ? s.secureStorage ? "API key saved securely. Leave blank to keep it, or paste a replacement." : "API key set for this session only. Leave blank to keep it. OS secure storage is unavailable."
        : "Paste your YouTube Data API key, then save and test it."}>
        <input
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          type="password"
          autoComplete="off"
          placeholder={s.youtubeConfigured ? "•••••••• (saved key)" : "Paste your API key"}
        />
      </Field>
      <div className="actions">
        <Button
          disabled={busy}
          onClick={async () => {
            if (apiKey) {
              if (!(await send({ type: "secrets", youtube: apiKey }))) return;
              setApiKey("");
            }
            await send({ type: "testYoutube" });
          }}
        >
          Save & test API
        </Button>
        <span className="muted" role="status">
          {s.youtube}
        </span>
      </div>
    </>
  );
  const spotifyForm = (
    <>
      <p>
        Spotify Premium and a developer app with Web Playback SDK access are
        required. Encore creates its own browser playback device; the Spotify
        app does not need to be open.
      </p>
      <p className="notice">
        Browser playback needs working Widevine DRM. A connected account alone
        does not prove playback. The player must report “Browser player ready”;
        test a track before relying on it.
      </p>
      <Button variant="secondary" onClick={() => open("spotify")}>
        Spotify developer dashboard <ExternalLink size={14} />
      </Button>
      <p>
        For an app in Development Mode, open its User Management tab, choose
        Add new user, and enter the name and Spotify email address of the
        account you will connect. This account needs access for Web Playback
        SDK playback. Then connect below using that same account.
      </p>
      <Field
        label="Redirect URI"
        hint="Add this exact URI to your Spotify application."
      >
        <div className="copy-field">
          <input readOnly value="http://127.0.0.1:17843/callback" />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Copy redirect URI"
            onClick={() => send({ type: "copyRedirectUri" })}
          >
            <Copy size={16} />
          </Button>
        </div>
      </Field>
      <Field label="Spotify Client ID" hint="No Client Secret is needed.">
        <input
          value={settings.clientId}
          onChange={(e) =>
            setDraft({ ...draft, clientId: e.target.value.trim() })
          }
        />
      </Field>
      <div className="actions">
        <Button
          disabled={busy}
          onClick={async () => {
            if (
              !(await send({
                type: "settings",
                settings: { clientId: settings.clientId },
              }))
            )
              return;
            setDraft({});
            await send({ type: "spotifyConnect" });
          }}
        >
          Connect Spotify
        </Button>
        <Button
          variant="secondary"
          onClick={() => send({ type: "spotifyDisconnect" })}
        >
          Disconnect
        </Button>
        <span role="status" className="muted">
          {s.spotify}
        </span>
      </div>
    </>
  );
  const baseForm = (
    <>
      <p>
        Your requests play first, then your listening queue, then this rotating
        playlist. New requests start after the current track finishes.
      </p>
      <Field
        label="Base playlist URL"
        hint="Public or unlisted YouTube playlists, or Spotify playlists you own or collaborate on. Up to 1,000 entries. A successful import replaces the stream playlist selection. Open Playlists to save and mix imports."
      >
        <input
          value={playlist}
          onChange={(e) => setPlaylist(e.target.value)}
          placeholder="https://www.youtube.com/playlist?list=…"
        />
      </Field>
      <Button
        disabled={busy || importingPlaylist || !playlist.trim()}
        onClick={async () => {
          setImportingPlaylist(true);
          setPlaylistResult("");
          try {
            const imported = await send({ type: "base", input: playlist });
            setPlaylistResult(
              imported
                ? "Playlist imported."
                : "Import failed. See the error above; your saved playlist is unchanged.",
            );
          } finally {
            setImportingPlaylist(false);
          }
        }}
      >
        {importingPlaylist ? "Importing playlist…" : "Import playlist"}
      </Button>
      <p role="status" className="muted">
        {importingPlaylist ? "Fetching playlist tracks…" : playlistResult}{" "}
        {s.base.length} base tracks saved
      </p>
    </>
  );
  const preset = s.settings.overlayPresets.find(item => item.id === selectedOverlay);
  const presetId = preset?.id;
  const appearance = overlayAppearance(s.settings, presetId);
  const updateAppearance = (patch: Partial<OverlayAppearance>) => {
    if (preset) config({ overlayPresets: s.settings.overlayPresets.map(item => item.id === preset.id ? { ...item, appearance: { ...item.appearance, ...patch } } : item) });
    else config(patch);
  };
  async function addOverlay() {
    if (!s) return;
    const id = crypto.randomUUID();
    if (await send({ type: "settings", settings: { overlayPresets: [...s.settings.overlayPresets, { id, name: `Overlay ${s.settings.overlayPresets.length + 1}`, appearance }] } })) setSelectedOverlay(id);
  }
  const overlayForm = (
    <>
      <p>
        A silent now-playing overlay for OBS. Add a Browser source at 960 × 320 for horizontal Canvas cards (260 for covers) or 960 × 1100 for vertical galleries
        and paste this URL. Changes appear live in OBS while Encore is open. Resize the source in OBS to fit your scene.
      </p>
      <Field label="Saved overlay" hint="Each overlay has its own URL and appearance. Use several Browser sources together in OBS.">
        <select aria-label="Saved overlay" value={presetId ?? ""} onChange={e => setSelectedOverlay(e.target.value)}>
          <option value="">Default overlay</option>
          {s.settings.overlayPresets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      <div className="row-actions">
        <Button variant="secondary" disabled={busy || s.settings.overlayPresets.length >= 20} onClick={addOverlay}>Add overlay</Button>
        {preset && <Button variant="ghost" disabled={busy} onClick={async () => {
          if (await send({ type: "settings", settings: { overlayPresets: s.settings.overlayPresets.filter(item => item.id !== preset.id) } })) setSelectedOverlay("");
        }}>Delete overlay</Button>}
      </div>
      {preset && <form key={`${preset.id}-${preset.name}`} onSubmit={e => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
        if (name) config({ overlayPresets: s.settings.overlayPresets.map(item => item.id === preset.id ? { ...item, name } : item) });
      }}>
        <Field label="Overlay name"><input name="name" required maxLength={60} defaultValue={preset.name} /></Field>
        <Button type="submit" variant="secondary" disabled={busy}>Save name</Button>
        <p className="muted">Renaming keeps the same URL. Deleting hides this overlay in existing OBS sources.</p>
      </form>}
      <Field label="Browser-source URL">
        <div className="copy-field">
          <input readOnly value={overlayUrl(s.overlayUrl, presetId)} />
          <Button
            variant="ghost"
            size="icon"
            aria-label="Copy overlay URL"
            onClick={() => send({ type: "copyOverlayUrl", presetId })}
          >
            <Copy size={16} />
          </Button>
        </div>
      </Field>
      <OverlayPreview state={s} appearance={appearance} />
      <p className="hint">Canvas shows the muted YouTube video in a square in OBS, taking precedence over vinyl. Preview uses cover art. Spotify does not expose Canvas videos; Spotify tracks retain cover art.</p>
      <div className="overlay-controls">
        <Field label="Overlay layout"><select aria-label="Overlay layout" value={appearance.overlayLayout} onChange={e => updateAppearance({ overlayLayout: e.target.value as Settings["overlayLayout"] })}>
          <option value="horizontal">Horizontal</option><option value="vertical">Vertical gallery</option>
        </select></Field>
        <Field label="Overlay style"><select aria-label="Overlay style" value={appearance.overlayTheme} onChange={e => updateAppearance({ overlayTheme: e.target.value as Settings["overlayTheme"] })}>
          <option value="card">Album card</option><option value="glass">Accent glass</option><option value="minimal">Minimal</option>
        </select></Field>
        {([ ["overlayAccent", "Accent colour"], ["overlayBackground", "Background colour"], ["overlayText", "Text colour"] ] as const).map(([name, label]) => <Field key={name} label={label}><input aria-label={label} type="color" value={appearance[name]} onChange={e => updateAppearance({ [name]: e.target.value })} /></Field>)}
        {([ ["overlayOpacity", "Background opacity", 0, 100, "%"], ["overlayRadius", "Corner radius", 0, 48, "px"], ["overlayWidth", "Card width", 300, 900, "px"] ] as const).map(([name, label, min, max, unit]) => <Field key={name} label={`${label} · ${appearance[name]}${unit}`}><input aria-label={label} type="range" min={min} max={max} value={appearance[name]} onChange={e => updateAppearance({ [name]: Number(e.target.value) })} /></Field>)}
      </div>
      <div className="overlay-toggles">
        {([ ["overlayCompact", "Compact layout"], ["overlayArtwork", "Show artwork"], ["overlayVinyl", "Spinning vinyl artwork"], ["overlayCanvas", "Canvas video artwork"], ["overlayProgress", "Show progress"], ["overlayRequester", "Show requester"], ["overlayHidePaused", "Hide when paused"] ] as const).map(([name, label]) => <Toggle key={name} label={label} checked={appearance[name]} onChange={v => updateAppearance({ [name]: v })} />)}
      </div>
      <Button variant="secondary" onClick={() => send({ type: "overlayTest", presetId })}>Open test overlay</Button>
      <p className="notice">
        Music plays in Encore. Capture Encore application audio once in OBS;
        keep this browser source muted. Provider content needs appropriate
        broadcast rights. Spotify’s platform is intended for personal listening
        and restricts broadcasting.
      </p>
    </>
  );
  function rows(
    tracks: Track[],
    kind: "request" | "listening" | "saved" | "base",
  ) {
    const filtered = tracks
      .map((t, i) => ({ t, i }))
      .filter(({ t }) =>
        `${t.title} ${t.author} ${t.user}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      );
    return (
      <div className="tracks">
        {filtered.length ? (
          filtered.map(({ t, i }) => (
            <div
              className="track"
              key={`${key(t)}-${i}`}
              draggable={kind === "request" && !search}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => {
                if (kind === "request") e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (kind === "request" && drag !== undefined)
                  void send({ type: "reorder", from: drag, to: i });
                setDrag(undefined);
              }}
            >
              <GripVertical className="drag-handle" size={18} aria-hidden="true" /><span className="position">{String(i + 1).padStart(2, "0")}</span>
              {artwork(t) ? (
                <img className="art" src={artwork(t)} alt="" loading="lazy" />
              ) : (
                <div className="art spotify-art">
                  <Music2 size={20} />
                </div>
              )}
              <div className="track-info">
                <strong>{t.title}</strong>
                <span>
                  {t.author}
                </span>
              </div>
              <span className="track-requester" title={kind === "request" ? `Requested by ${t.user}` : kind === "base" ? "Stream playlist" : "Personal listening"}>
                <span className="requester-avatar" aria-hidden="true">{kind === "base" ? <ListMusic size={15} /> : t.user.slice(0, 1).toUpperCase()}</span>
                {kind === "request" ? `Requested by ${t.user}` : kind === "base" ? "Base playlist" : "Personal listening"}
              </span>
              <Provider source={t.source} />
              <span className="duration">{time(t.duration)}</span>
              <div className="row-menu">
                <Button variant="ghost" size="icon" aria-label={`Actions for ${t.title}`} aria-expanded={rowMenu === `${kind}-${i}`} onClick={() => setRowMenu(rowMenu === `${kind}-${i}` ? null : `${kind}-${i}`)}><MoreVertical size={20} /></Button>
                {rowMenu === `${kind}-${i}` && <div className="row-actions" onClick={() => setRowMenu(null)}>
                {kind === "request" && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${t.title} up`}
                      disabled={i === 0 || busy}
                      onClick={() =>
                        send({ type: "reorder", from: i, to: i - 1 })
                      }
                    >
                      <ArrowUp size={14} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${t.title} down`}
                      disabled={i === tracks.length - 1 || busy}
                      onClick={() =>
                        send({ type: "reorder", from: i, to: i + 1 })
                      }
                    >
                      <ArrowDown size={14} />
                    </Button>
                  </>
                )}
                {kind === "saved" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Queue ${t.title} for listening`}
                    onClick={() =>
                      send({
                        type: "listen",
                        input:
                          t.source === "youtube"
                            ? "https://youtu.be/" + t.id
                            : "https://open.spotify.com/track/" + t.id,
                      })
                    }
                  >
                    <Plus size={16} />
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Favourite ${t.title}`}
                  aria-pressed={s!.favorites.some((f) => key(f) === key(t))}
                  onClick={() => send({ type: "favorite", key: key(t) })}
                >
                  <Heart
                    size={15}
                    fill={
                      s!.favorites.some((f) => key(f) === key(t))
                        ? "currentColor"
                        : "none"
                    }
                  />
                </Button>
                {kind !== "saved" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${t.title}`}
                    onClick={() => send({ type: "remove", key: key(t) })}
                  >
                    <Trash2 size={15} />
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Ban ${t.title}`}
                  onClick={() => send({ type: "ban", key: key(t) })}
                >
                  <Ban size={14} />
                </Button>
                </div>}
              </div>
            </div>
          ))
        ) : (
          <div className="empty">
            <ListMusic size={32} />
            <h3>{search ? "No matching tracks" : "A little quiet in here"}</h3>
            <p>
              {kind === "request"
                ? "Add a request above, or let your listening queue play."
                : "Add some music to make yourself at home."}
            </p>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="app">
      <aside className="navigation">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Queue");
          }}
        >
          <AudioLines />
          <span>encore</span>
        </a>
        <nav aria-label="Main navigation">
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                className={`${page === p ? "active" : ""} ${p === "Settings" ? "nav-settings" : ""}`}
                onClick={() => {
                  setPage(p);
                  setSearch("");
                }}
                title={p === "Queue" ? "Queue / Up Next" : p}
                aria-label={p === "Queue" ? "Queue / Up Next" : p}
                aria-current={page === p ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{p === "Queue" ? "Queue / Up Next" : p === "About" ? "Help & about" : p}</span>
                {p === "Queue" && s.queue.length > 0 && (
                  <em>{s.queue.length}</em>
                )}
              </button>
            );
          })}
        </nav>
        <div className="nav-footer">
          <span
            className={`dot ${s.streamerbot === "Connected" ? "online" : ""}`}
          />
          <span>
            {s.streamerbot === "Connected"
              ? "Streamer.bot online"
              : "Streamer.bot offline"}
          </span>
          <small>ENCORE {s.appVersion}</small>
        </div>
      </aside>
      <main className="workspace">
        <div className="content">
          <div className="requests-control"><Toggle label="Accept requests" checked={s.settings.requests} onChange={v => config({ requests: v })} /></div>
          {(s.error || localError) && (
            <div className="alert" role="alert">
              {localError || s.error}
              {s.playbackHistory[0]?.reason.startsWith("youtube-") && <Button variant="ghost" onClick={() => setAlternative(s.playbackHistory[0].track)}>Find another version</Button>}
            </div>
          )}
          {page === "Listening" && s.current && <Button variant="ghost" onClick={() => setAlternative(s.current)}>Find another version of the current song</Button>}
          {alternative && <section ref={alternativePanel} className="section alternative-search" aria-label="Find another version">
            <div className="list-toolbar"><h2>Another version of {alternative.title}</h2><Button variant="ghost" onClick={() => setAlternative(null)}>Close alternative search</Button></div>
            <p>Choose a recording from Spotify or YouTube to add to personal listening. The original recording is excluded.</p>
            <SongSearch key={key(alternative)} label="Alternative song search" initialQuery={`${alternative.title} ${alternative.author}`.trim().slice(0, 1000)} excludeKey={key(alternative)} busy={busy} add={input => send({ type: "listen", input })} />
          </section>}
          {s.updateReady && (
            <div className="notice" role="status">
              <p>{s.updateStatus}</p>
              <Button disabled={busy} onClick={() => send({ type: "installUpdate" })}>
                Restart and install
              </Button>
            </div>
          )}
          {["Queue", "Listening", "Favourites", "History"].includes(page) && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">
                    {page === "Queue" ? "UP NEXT" : "YOUR LIBRARY"}
                  </span>
                  <h1>{page === "Queue" ? "Queue / Up Next" : page}</h1>
                  <p>
                    {page === "Queue"
                      ? "Your music, in good company"
                      : page === "Listening"
                        ? "Music for you, with or without Streamer.bot."
                        : page === "Favourites"
                          ? "Keep the good ones close."
                          : "Completed and skipped songs, with a reason for every skip."}
                  </p>
                </div>
                <span className="count">
                  {page === "Queue"
                    ? s.queue.length + s.listening.length
                    : page === "Listening"
                      ? s.listening.length
                      : page === "Favourites"
                        ? s.favorites.length
                        : s.playbackHistory.length}{" "}
                  tracks
                </span>
              </div>
              {["Queue", "Listening"].includes(page) && (
                <SongSearch key={page} label={page === "Queue" ? "Request track" : "Add listening track"} busy={busy} add={input => send({ type: page === "Listening" ? "listen" : "request", input })} />
              )}
              <div className="list-toolbar">
                {page === "Queue" ? <div className="queue-filters" role="group" aria-label="Queue filters">{["All", "Requests", "Listening", "Playlist"].map(filter => <button key={filter} aria-label={`Show ${filter.toLowerCase()} tracks`} aria-pressed={queueFilter === filter} onClick={() => setQueueFilter(filter)}>{filter}</button>)}</div> : <span>{page.toUpperCase()}</span>}
                <input type="search" aria-label="Filter tracks" placeholder="Filter tracks" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              {page === "Queue" && <div className="queue-summary"><span>{s.queue.length + s.listening.length + upcomingBase.length} tracks · {time([...s.queue, ...s.listening, ...upcomingBase].reduce((n, t) => n + t.duration, 0))}</span><small>Requests first · current song finishes before the next request</small></div>}
              {page === "History" ? <PlaybackHistory entries={s.playbackHistory} search={search} busy={busy} find={setAlternative} replay={track => void send({ type: "listen", input: songLink(track) })} /> : <>
              <div className="track-columns" aria-hidden="true"><span>#</span><span>Track</span><span>Requested by</span><span>Source</span><span>Duration</span><span /></div>
              {(page !== "Queue" || queueFilter === "All" || queueFilter === "Requests") && rows(
                page === "Queue"
                  ? s.queue
                  : page === "Listening"
                    ? s.listening
                    : page === "Favourites"
                      ? s.favorites
                      : s.history,
                page === "Queue"
                  ? "request"
                  : page === "Listening"
                    ? "listening"
                    : "saved",
              )}
              </>}
              {page === "Queue" && <>
                {(queueFilter === "All" || queueFilter === "Listening") && <section className="section queue-lane" aria-label="Personal listening up next">
                  <h2>Personal listening <span className="count">{s.listening.length} tracks</span></h2>
                  {rows(s.listening, "listening")}
                </section>}
                {(queueFilter === "All" || queueFilter === "Playlist") && <section className="section queue-lane" aria-label="Stream playlist up next">
                  <h2>Stream playlist</h2>
                  <p>{s.playlists.find(item => item.id === s.activePlaylistId)?.name ?? "Background rotation"} · {upcomingBase.length} available tracks{s.baseShuffle ? " · Shuffled" : ""}. New requests take priority.</p>
                  {upcomingBase.length ? rows(upcomingBase, "base") : <p>No available stream tracks. Choose a playlist or review bans on the Playlists and Settings pages.</p>}
                </section>}
              </>}
            </>
          )}
          {page === "Playlists" && <>
            <div className="page-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h1>Playlists</h1><p>A home for your music. Mix services, arrange songs, and choose your stream soundtrack.</p></div><span className="count">{s.playlists.length} playlists</span></div>
            <PlaylistLibrary state={s} busy={busy} send={send} />
            <details className="section legacy-import">
              <summary>Import directly into the stream rotation</summary>
              <p>Replaces the current stream rotation. To keep an editable collection, open a saved playlist above and use Append playlist.</p>
              {baseForm}
            </details>
          </>}
          {page === "Setup" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">MAKE YOURSELF AT HOME</span>
                  <h1>Set up Encore</h1>
                  <p>
                    Your progress is saved. Optional services can be added
                    later.
                  </p>
                </div>
              </div>
              <div className="steps">
                {steps.map((name, i) => (
                  <button
                    key={name}
                    aria-current={
                      s.settings.setupStep === i ? "step" : undefined
                    }
                    className={s.settings.setupStep === i ? "selected" : ""}
                    onClick={() => config({ setupStep: i })}
                  >
                    <span>
                      {i < s.settings.setupStep ? <Check size={13} /> : i + 1}
                    </span>
                    {name}
                  </button>
                ))}
              </div>
              <section className="section setup-section">
                <span className="eyebrow">
                  STEP {Math.min(s.settings.setupStep, 7) + 1} OF 8
                </span>
                <h2>{steps[Math.min(s.settings.setupStep, 7)]}</h2>
                {s.settings.setupStep === 0 && (
                  <>
                    <p>
                      One player for music and viewer requests. Listen on
                      your own, or connect Streamer.bot to bring chat into the
                      queue.
                    </p>
                    <p>
                      Requests take priority over your listening queue and base
                      playlist. Encore starts paused each time you open it.
                    </p>
                    <p className="notice">
                      YouTube uses its visible player. Spotify browser audio
                      requires Premium, a supported DRM runtime and a successful
                      playback test. No other music app is required.
                    </p>
                  </>
                )}
                {s.settings.setupStep === 1 && (
                  <>
                    <p>
                      In Streamer.bot, enable Servers → WebSocket Server on
                      127.0.0.1. Keep Streamer.bot running while you accept chat
                      requests. Personal listening works without it.
                    </p>
                    {settingsForm}
                    <Button variant="ghost" onClick={() => open("streamerbot")}>
                      Connection guide <ExternalLink size={14} />
                    </Button>
                  </>
                )}
                {s.settings.setupStep === 2 && (
                  <>
                    <p>
                      Copy the original Better Song Request 1.1.0 action
                      package, then paste it in Streamer.bot’s Import window.
                      Review imported commands and moderator permissions before
                      enabling them.
                    </p>
                    <div className="actions">
                      <Button onClick={() => send({ type: "copyImport" })}>
                        <Copy size={15} />
                        Copy actions
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={s.streamerbot !== "Connected"}
                        onClick={() => send({ type: "checkImport" })}
                      >
                        Check import
                      </Button>
                    </div>
                    <p role="status">{s.importStatus}</p>
                  </>
                )}
                {s.settings.setupStep === 3 && youtubeForm}
                {s.settings.setupStep === 4 && spotifyForm}
                {s.settings.setupStep === 5 && baseForm}
                {s.settings.setupStep === 6 && overlayForm}
                {s.settings.setupStep >= 7 && (
                  <>
                    <ul className="checklist">
                      <li>Streamer.bot: {s.streamerbot}</li>
                      <li>YouTube API: {s.youtube}</li>
                      <li>Spotify: {s.spotify}</li>
                      <li>Base playlist: {s.base.length} tracks</li>
                      <li>
                        Secure credentials:{" "}
                        {s.secureStorage
                          ? "OS encryption available"
                          : "Session only"}
                      </li>
                    </ul>
                    <p>
                      Paste a track below, add it, then press Play. This
                      confirms actual playback, not just account access.
                    </p>
                    <SongSearch label="Test request" busy={busy} add={input => send({ type: "request", input })} />
                  </>
                )}
                <div className="setup-navigation">
                  <Button
                    variant="secondary"
                    disabled={s.settings.setupStep === 0 || busy}
                    onClick={() =>
                      config({ setupStep: s.settings.setupStep - 1 })
                    }
                  >
                    Back
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => {
                      if (s.settings.setupStep >= 7) {
                        config({ setupComplete: true });
                        setPage("Queue");
                      } else config({ setupStep: s.settings.setupStep + 1 });
                    }}
                  >
                    {s.settings.setupStep >= 7
                      ? "Open player"
                      : s.settings.setupStep === 0
                        ? "Get started"
                        : "Continue / skip"}
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </section>
            </>
          )}
          {page === "Overlay" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">ON AIR</span>
                  <h1>Now-playing overlay</h1>
                  <p>Give your music a place on stream.</p>
                </div>
              </div>
              <section className="section">{overlayForm}</section>
            </>
          )}
          {page === "Settings" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">THE DETAILS</span>
                  <h1>Settings</h1>
                  <p>Connections, requests and your desktop.</p>
                </div>
              </div>
              <section className="section">
                <h2>Streamer.bot</h2>
                {settingsForm}
              </section>
              <section className="section">
                <h2>YouTube</h2>
                {youtubeForm}
              </section>
              <section className="section">
                <h2>Spotify</h2>
                {spotifyForm}
              </section>
              <section className="section">
                <h2>Connect Surge</h2>
                <p className="hint">Copy this private key into Surge’s provider settings to send its music queue and chat requests to this Encore player. {s.secureStorage ? "The key is saved with Encore’s operating-system encrypted data." : "OS secure storage is unavailable, so this key will change when Encore restarts; copy it again after each restart."}</p>
                <Button variant="secondary" disabled={!s.surgeBridgeReady} onClick={() => send({ type: "copySurgeToken" })}>
                  <Copy size={16} /> Copy Surge connection key
                </Button>
              </section>
              <DiscordSettings state={s} busy={busy} send={send} />
              <ShortcutSettings state={s} busy={busy} send={send} />
              <section className="section">
                <h2>Request rules</h2>
                <div className="form-grid">
                  {(
                    [
                      ["userLimit", "Requests per user"],
                      ["globalLimit", "Global queue limit"],
                      ["maxMinutes", "Maximum minutes per track"],
                      ["votes", "Votes to skip"],
                    ] as const
                  ).map(([k, label]) => (
                    <Field key={k} label={label}>
                      <input
                        type="number"
                        min="1"
                        value={settings[k]}
                        onChange={(e) =>
                          setDraft({ ...draft, [k]: Number(e.target.value) })
                        }
                      />
                    </Field>
                  ))}
                </div>
                <Field
                  label="Chat response"
                  hint="Placeholders: {user} and {message}. Responses are rate limited."
                >
                  <input
                    value={settings.reply}
                    onChange={(e) =>
                      setDraft({ ...draft, reply: e.target.value })
                    }
                  />
                </Field>
                <Button
                  disabled={busy}
                  onClick={async () => {
                    await send({ type: "settings", settings: draft });
                    setDraft({});
                  }}
                >
                  Save rules
                </Button>
              </section>
              <section className="section">
                <h2>Desktop & data</h2>
                <Toggle
                  label="Close to tray (Spotify continues; YouTube pauses)"
                  checked={s.settings.closeToTray}
                  onChange={(v) => config({ closeToTray: v })}
                />
                <Toggle
                  label="Launch at login (installed Windows app)"
                  checked={s.settings.launchAtLogin}
                  onChange={(v) => config({ launchAtLogin: v })}
                />
                <p className="muted">
                  Data folder: <code>{s.dataPath}</code>
                </p>
                <div className="actions">
                  <Button
                    variant="secondary"
                    onClick={() => send({ type: "export" })}
                  >
                    Export backup
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => send({ type: "import" })}
                  >
                    Restore backup
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      config({ setupStep: 0 });
                      setPage("Setup");
                    }}
                  >
                    Reopen setup
                  </Button>
                </div>
                <small>
                  Backups contain queues and preferences, never account
                  credentials. Restore replaces current state and pauses
                  playback.
                </small>
              </section>
              <section className="section">
                <h2>Banned tracks</h2>
                {s.banned.length ? (
                  s.banned.map((id) => (
                    <div className="ban-row" key={id}>
                      <code>{id}</code>
                      <Button
                        variant="ghost"
                        onClick={() => send({ type: "unban", key: id })}
                      >
                        Unban
                      </Button>
                    </div>
                  ))
                ) : (
                  <p>No banned tracks.</p>
                )}
              </section>
            </>
          )}
          {page === "About" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">BUILT ON GOOD WORK</span>
                  <h1>Encore</h1>
                  <p>Version {s.appVersion} · GPL-3.0</p>
                </div>
              </div>
              <section className="section">
                <h2>Music, with company</h2>
                <p>
                  Encore is based on Better Song Request by HackMe_, adding a
                  desktop player, setup and coordinated playback.
                </p>
                <div className="actions">
                  <Button variant="secondary" onClick={() => open("upstream")}>
                    Upstream project <ExternalLink size={14} />
                  </Button>
                  <Button variant="secondary" onClick={() => open("license")}>
                    Licence
                  </Button>
                  <Button variant="secondary" onClick={() => open("releases")}>
                    Open releases
                  </Button>
                </div>
                <p>Installed copies check stable GitHub releases automatically and download updates in the background. Restart when you finish listening to install. Portable copies update through Open releases.</p>
                <p>{s.updateStatus || "Updates have not been checked."}</p>
                <Button
                  variant="secondary"
                  onClick={() => send({ type: "checkUpdates" })}
                >
                  Check for updates
                </Button>
              </section>
              <section className="section">
                <h2>Diagnostics</h2>
                <p>
                  {s.secureStorage
                    ? "OS secure storage available."
                    : "Credentials are session-only: secure storage unavailable."}
                </p>
                <Button
                  variant="secondary"
                  onClick={() => send({ type: "diagnostics" })}
                >
                  <Copy size={15} />
                  Copy redacted diagnostics
                </Button>
                <pre>
                  {s.logs.join("\n") || "No errors recorded this session."}
                </pre>
              </section>
            </>
          )}
        </div>
        <aside className="now-panel" aria-label="Now playing">
          <h2 className="panel-heading">Now playing</h2>
          <div className={`provider-space ${s.current?.source === "youtube" ? "youtube-space" : ""}`} aria-label="Provider browser playback area"><Cover track={s.current} className="now-art" />{!s.current && <span>Your soundtrack starts here</span>}</div>
          <div className="now-details">
          <section className="now-info" aria-label="Current track">
            <h2>{s.current?.title || "Find your next favourite"}</h2>
            <p>{s.current?.author || "Add music to either queue and press Play."}</p>
            {s.current && <div className="now-source"><Provider source={s.current.source} /><span>·</span><span className="requester">{s.currentLane === "request" ? "Requested by " + s.current.user : s.currentLane === "listening" ? "Personal listening" : "From your base playlist"}</span></div>}
            <Timeline state={s} send={send} disabled={busy} compact />
          </section>
          <section className="up-next" aria-label="Next track preview"><h3>Up next</h3>{(() => { const next = s.queue[0] ?? s.listening[0] ?? upcomingBase[0]; return next ? <div className="next-track"><Cover track={next} /><div><strong>{next.title}</strong><span>{next.author}</span><small><Provider source={next.source} /> · {s.queue.length ? `Requested by ${next.user}` : s.listening.length ? "Personal listening" : "Base playlist"}</small></div><span>{time(next.duration)}</span></div> : <p>Add a song to keep the music going.</p>; })()}</section>
          <Button className="view-overlay" variant="secondary" onClick={() => send({ type: "overlayTest" })}><Monitor size={20} /> View overlay <ExternalLink size={15} /></Button>
          <div className="connection-list">
            <div>
              <span
                className={`dot ${s.streamerbot === "Connected" ? "online" : ""}`}
              />
              Streamer.bot<small>{s.streamerbot}</small>
            </div>
            <div>
              <span
                className={`dot ${s.youtube.startsWith("API verified") ? "online" : ""}`}
              />
              YouTube<small>{s.youtube}</small>
            </div>
            <div>
              <span
                className={`dot ${s.spotify === "Browser player ready" ? "online" : ""}`}
              />
              Spotify<small>{s.spotify}</small>
            </div>
          </div>
          </div>
        </aside>
      </main>
      <Playback state={s} send={send} busy={busy} showQueue={() => setPage("Queue")} />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WindowChrome><App /></WindowChrome>
  </StrictMode>,
);
