import { lazy } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import FeatureContent from './components/FeatureContent.jsx';
import AppShell from './components/layout/AppShell.jsx';
import AdminRoute from './components/admin/AdminRoute.jsx';
import RequireAccount from './components/RequireAccount.jsx';
import { useCommunity } from './state/CommunityContext.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Nur die aufgerufene Seite laden. Die Zugriffsschranken stehen weiterhin vor den Seiten.
const EventsPage = lazy(() => import('./pages/EventsPage.jsx'));
const EventDetailPage = lazy(() => import('./pages/EventDetailPage.jsx'));
const IdeasPage = lazy(() => import('./pages/IdeasPage.jsx'));
const NewIdeaPage = lazy(() => import('./pages/NewIdeaPage.jsx'));
const IdeaDetailPage = lazy(() => import('./pages/IdeaDetailPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx'));
const MePage = lazy(() => import('./pages/MePage.jsx'));
const InterestsPage = lazy(() => import('./pages/InterestsPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const HelpPage = lazy(() => import('./pages/HelpPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage.jsx'));
const CommunityPage = lazy(() => import('./pages/CommunityPage.jsx'));
const CommunityGroupsPage = lazy(() => import('./pages/CommunityGroupsPage.jsx'));
const PeoplePage = lazy(() => import('./pages/PeoplePage.jsx'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage.jsx'));
const ProfileSharingPage = lazy(() => import('./pages/ProfileSharingPage.jsx'));
const TutoringPage = lazy(() => import('./pages/TutoringPage.jsx'));
const TutoringFormPage = lazy(() => import('./pages/TutoringFormPage.jsx'));
const TutoringDetailPage = lazy(() => import('./pages/TutoringDetailPage.jsx'));
const GamesPage = lazy(() => import('./pages/GamesPage.jsx'));
const SymbolPairsPage = lazy(() => import('./pages/SymbolPairsPage.jsx'));
const PaperFlightPage = lazy(() => import('./pages/PaperFlightPage.jsx'));
const BridgeRunnerPage = lazy(() => import('./pages/BridgeRunnerPage.jsx'));
const ChessPage = lazy(() => import('./pages/ChessPage.jsx'));
const ChatPage = lazy(() => import('./pages/ChatPage.jsx'));
const ChatRoomPage = lazy(() => import('./pages/ChatRoomPage.jsx'));
const ChatConversationPage = lazy(() => import('./pages/ChatConversationPage.jsx'));

// Admin-Bereich: wird erst heruntergeladen, wenn AdminRoute den Zugriff erlaubt (lazy loading).
const AdminLayout = lazy(() => import('./components/admin/AdminLayout.jsx'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage.jsx'));
const AdminEventsPage = lazy(() => import('./pages/admin/AdminEventsPage.jsx'));
const AdminEventFormPage = lazy(() => import('./pages/admin/AdminEventFormPage.jsx'));
const AdminIdeasPage = lazy(() => import('./pages/admin/AdminIdeasPage.jsx'));
// Chat-Moderation: nur für Moderator:innen/Admins – erst bei Bedarf laden. Rechte prüft die Datenbank.
const ChatModerationPage = lazy(() => import('./pages/ChatModerationPage.jsx'));

// Erst nach bestätigter Freigabe Detail-RPCs starten. Die Chatseite zeigt
// den bestehenden Lade-, Fehler- oder Sperrhinweis auch bei Direktaufrufen.
function ChatThread({ children }) {
  const { enabled } = useCommunity();
  return enabled ? children : <ChatPage />;
}

/** Leitet alte Links wie /games/chess auf /community/games/chess um (ersetzt den Verlaufseintrag). */
function LegacyGameRedirect() {
  const { game } = useParams();
  return <Navigate to={`/community/games/${encodeURIComponent(game)}`} replace />;
}

/**
 * Alle Seiten der App. Jede Hauptseite (Bottom-Navigation) hat eigene
 * Unterseiten, statt alles auf einer langen Seite zu zeigen.
 */
export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />

        {/* Öffentlich (ohne Anmeldung): Start (Gäste: Begrüßung), Community-Übersicht, Spiele, Login, Hilfe, Über */}
        <Route path="community" element={<CommunityPage />} />
        {/* Community → Spiele: Kerems Spiele (Codex-Version); Bestenlisten nur mit Konto */}
        <Route path="community/games" element={<GamesPage />} />
        <Route path="community/games/symbol-pairs" element={<SymbolPairsPage />} />
        <Route path="community/games/paper-flight" element={<PaperFlightPage />} />
        <Route path="community/games/bridge-runner" element={<BridgeRunnerPage />} />
        <Route path="community/games/chess" element={<ChessPage />} />
        {/* Alte Spiele-Adressen (Spiele waren vorher ein eigener Hauptbereich /games) → Community → Spiele */}
        <Route path="games" element={<Navigate to="/community/games" replace />} />
        <Route path="games/:game" element={<LegacyGameRedirect />} />
        {/* Netzwerk-Bereich entfernt: alte Links/Lesezeichen (/network, /network/schools/…, /network/projects/…) → Entdecken */}
        <Route path="network/*" element={<Navigate to="/discover" replace />} />

        {/* Nur für Mitglieder: Gäste sehen „Bitte anmelden“ (RequireAccount) – keine erfundenen Inhalte */}
        <Route element={<RequireAccount />}>
          {/* Bereich „Entdecken“ (Codex-Struktur): Übersicht + bestehende Events/Ideen-Routen */}
          <Route path="discover" element={<DiscoverPage />} />

          <Route path="events" element={<FeatureContent feature="events" page><EventsPage /></FeatureContent>} />
          <Route path="events/:eventId" element={<FeatureContent feature="events" page><EventDetailPage /></FeatureContent>} />

          <Route path="ideas" element={<FeatureContent feature="ideas" page><IdeasPage /></FeatureContent>} />
          <Route path="ideas/new" element={<FeatureContent feature="ideas" page><NewIdeaPage /></FeatureContent>} />
          <Route path="ideas/:ideaId" element={<FeatureContent feature="ideas" page><IdeaDetailPage /></FeatureContent>} />

          {/* Nachhilfe-Börse (Codex-Funktion, Claude-Backend: Migration 011) */}
          <Route path="tutoring" element={<TutoringPage />} />
          <Route path="tutoring/new" element={<TutoringFormPage />} />
          <Route path="tutoring/:entryId" element={<TutoringDetailPage />} />
          <Route path="tutoring/:entryId/edit" element={<TutoringFormPage />} />

          {/* Projekt- und Eventgruppen = Projekt-/Eventräume aus dem Chat (Migration 014), Beiträge = Nachrichten */}
          <Route path="community/groups" element={<CommunityGroupsPage />} />
          <Route path="community/people" element={<PeoplePage />} />
          <Route path="community/people/:profileId" element={<PublicProfilePage />} />

          {/* Chatroom (Migration 014) – aus, bis in der Datenbank eingeschaltet (chat_config.enabled) */}
          <Route path="chat" element={<ChatPage />} />
          <Route path="chat/rooms/:roomId" element={<ChatThread><ChatRoomPage /></ChatThread>} />
          <Route path="chat/conversations/:conversationId" element={<ChatThread><ChatConversationPage /></ChatThread>} />
          <Route path="chat/moderation" element={<ChatModerationPage />} />

          <Route path="me" element={<MePage />} />
          <Route path="me/notifications" element={<NotificationsPage />} />
          <Route path="me/interests" element={<InterestsPage />} />
          <Route path="me/settings" element={<SettingsPage />} />
          <Route path="me/sharing" element={<ProfileSharingPage />} />
        </Route>

        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        <Route path="about" element={<AboutPage />} />
        <Route path="help" element={<HelpPage />} />

        {/* /admin/* – Anzeige-Schutz durch AdminRoute; echte Prüfung in der Datenbank */}
        <Route path="admin" element={<AdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="events" element={<AdminEventsPage />} />
            <Route path="events/new" element={<AdminEventFormPage />} />
            <Route path="events/:eventId/edit" element={<AdminEventFormPage />} />
            <Route path="ideas" element={<AdminIdeasPage />} />
            <Route path="*" element={<NotFoundPage backTo="/admin" />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
