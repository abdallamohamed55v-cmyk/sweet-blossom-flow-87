import { useEffect, useState, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import ErrorBoundary from "@/components/ErrorBoundary";
import OfflineBanner from "@/components/OfflineBanner";
import CookieConsent from "./components/CookieConsent";
import TranslationWrapper from "./components/TranslationWrapper";

// Critical pages — eagerly loaded
import AuthPage from "./pages/AuthPage";
import OAuthCallbackPage from "./pages/OAuthCallbackPage";
import ChatPage from "./pages/ChatPage";
import LandingPage from "./pages/LandingPage";

// Lazy-loaded pages
const MediaHubPage = lazy(() => import("./pages/MediaHubPage"));
const MediaPreviewPage = lazy(() => import("./pages/MediaPreviewPage"));
const TemplatePreviewPage = lazy(() => import("./pages/TemplatePreviewPage"));

const BuildHomePage = lazy(() => import("./pages/BuildHomePage"));
const BuildWorkspacePage = lazy(() => import("./pages/BuildWorkspacePage"));
const CommunityPage = lazy(() => import("./pages/CommunityPage"));
const ProjectDomainsPage = lazy(() => import("./pages/ProjectDomainsPage"));
const DomainsSettingsPage = lazy(() => import("./pages/DomainsSettingsPage"));
const PricingPage = lazy(() => import("./pages/PricingPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const CustomizationPage = lazy(() => import("./pages/CustomizationPage"));
const ProfileSettingsPage = lazy(() => import("./pages/ProfileSettingsPage"));
const BillingPage = lazy(() => import("./pages/BillingPage"));
const BillingSuccessPage = lazy(() => import("./pages/BillingSuccessPage"));
const ReferralsPage = lazy(() => import("./pages/ReferralsPage"));
const LanguagePage = lazy(() => import("./pages/LanguagePage"));
const IntegrationsPage = lazy(() => import("./pages/IntegrationsPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ChangeEmailPage = lazy(() => import("./pages/ChangeEmailPage"));
const ChangePasswordPage = lazy(() => import("./pages/ChangePasswordPage"));
const DeleteAccountPage = lazy(() => import("./pages/DeleteAccountPage"));
const WithdrawPage = lazy(() => import("./pages/WithdrawPage"));
const NotificationSettingsPage = lazy(() => import("./pages/NotificationSettingsPage"));
const OAuthAuthorizePage = lazy(() => import("./pages/OAuthAuthorizePage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const SharedChatPage = lazy(() => import("./pages/SharedChatPage"));
const AcceptInvitePage = lazy(() => import("./pages/AcceptInvitePage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const ImageStudioPage = lazy(() => import("./pages/ImageStudioPage"));
const VideoStudioPage = lazy(() => import("./pages/VideoStudioPage"));
const EgyptPage = lazy(() => import("./pages/EgyptPage"));
const CookiePolicyPage = lazy(() => import("./pages/CookiePolicyPage"));
const SecurityPage = lazy(() => import("./pages/SecurityPage"));
const SupportPage = lazy(() => import("./pages/SupportPage"));
const EnterprisePage = lazy(() => import("./pages/EnterprisePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const VideoToTextPage = lazy(() => import("./pages/tools/VideoToTextPage"));
const AIPersonalizationPage = lazy(() => import("./pages/AIPersonalizationPage"));
const MemoryPage = lazy(() => import("./pages/MemoryPage"));
const ResearchPreviewPage = lazy(() => import("./pages/ResearchPreviewPage"));
const InpaintPage = lazy(() => import("./pages/tools/InpaintPage"));
const ClothesChangerPage = lazy(() => import("./pages/tools/ClothesChangerPage"));
const HeadshotPage = lazy(() => import("./pages/tools/HeadshotPage"));
const BgRemoverPage = lazy(() => import("./pages/tools/BgRemoverPage"));
const FaceSwapPage = lazy(() => import("./pages/tools/FaceSwapPage"));
const RelightPage = lazy(() => import("./pages/tools/RelightPage"));
const ColorizerPage = lazy(() => import("./pages/tools/ColorizerPage"));
const CharacterSwapPage = lazy(() => import("./pages/tools/CharacterSwapPage"));
const StoryboardPage = lazy(() => import("./pages/tools/StoryboardPage"));
const SketchToImagePage = lazy(() => import("./pages/tools/SketchToImagePage"));
const RetouchingPage = lazy(() => import("./pages/tools/RetouchingPage"));
const RemoverPage = lazy(() => import("./pages/tools/RemoverPage"));
const HairChangerPage = lazy(() => import("./pages/tools/HairChangerPage"));
const CartoonPage = lazy(() => import("./pages/tools/CartoonPage"));
const AvatarGeneratorPage = lazy(() => import("./pages/tools/AvatarGeneratorPage"));
const ProductPhotoPage = lazy(() => import("./pages/tools/ProductPhotoPage"));
const LogoGeneratorPage = lazy(() => import("./pages/tools/LogoGeneratorPage"));
const PerspectiveCorrectionPage = lazy(() => import("./pages/tools/PerspectiveCorrectionPage"));
const VideoSwapPage = lazy(() => import("./pages/tools/VideoSwapPage"));
const VideoUpscalePage = lazy(() => import("./pages/tools/VideoUpscalePage"));
const TalkingPhotoPage = lazy(() => import("./pages/tools/TalkingPhotoPage"));
const VideoExtenderPage = lazy(() => import("./pages/tools/VideoExtenderPage"));
const AutoCaptionPage = lazy(() => import("./pages/tools/AutoCaptionPage"));
const LipSyncPage = lazy(() => import("./pages/tools/LipSyncPage"));
const GreenScreenPage = lazy(() => import("./pages/tools/GreenScreenPage"));
const VideoColorizerPage = lazy(() => import("./pages/tools/VideoColorizerPage"));
const VideoWatermarkPage = lazy(() => import("./pages/tools/VideoWatermarkPage"));
const VideoBgReplacerPage = lazy(() => import("./pages/tools/VideoBgReplacerPage"));
const VideoIntroPage = lazy(() => import("./pages/tools/VideoIntroPage"));
const VideoDenoisePage = lazy(() => import("./pages/tools/VideoDenoisePage"));
const ThumbnailGeneratorPage = lazy(() => import("./pages/tools/ThumbnailGeneratorPage"));
const SkillsSettingsPage = lazy(() => import("./pages/SkillsSettingsPage"));
const SkillsNewPage = lazy(() => import("./pages/SkillsNewPage"));

const queryClient = new QueryClient();

const LazyFallback = () => <div className="h-screen bg-background" />;

// Scroll to top on every route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);
  return null;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (mounted) {
        setAuthenticated(!!session);
        setLoading(false);
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setAuthenticated(!!session);
        setLoading(false);
      }
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  if (loading) return <div className="h-screen bg-background" />;
  if (!authenticated) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

const App = () => {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);
    else document.documentElement.setAttribute("data-theme", "light");
    const savedAccent = localStorage.getItem("accent");
    if (savedAccent) document.documentElement.style.setProperty("--primary", savedAccent);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user?.id || null;
      const lastUserId = localStorage.getItem("megsy_last_user_id");

      if (userId && lastUserId && userId !== lastUserId) {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("megsy_cache_")) keysToRemove.push(key);
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
        queryClient.clear();
      }

      if (userId) localStorage.setItem("megsy_last_user_id", userId);

      if (event === "SIGNED_OUT") {
        localStorage.removeItem("megsy_last_user_id");
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith("megsy_cache_")) keysToRemove.push(key);
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
        queryClient.clear();
      }

      setCurrentUserId(userId);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUserId(session?.user?.id || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <TranslationWrapper>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ErrorBoundary>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <ScrollToTop />
              <OfflineBanner />
              <CookieConsent />
              <Suspense fallback={<LazyFallback />}>
                <Routes>
                  {/* Auth */}
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/auth/callback/:provider" element={<OAuthCallbackPage />} />
                  <Route path="/oauth/authorize" element={<OAuthAuthorizePage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  {/* Public / marketing */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/egypt" element={<EgyptPage />} />
                  <Route path="/cookies" element={<CookiePolicyPage />} />
                  <Route path="/support" element={<SupportPage />} />
                  <Route path="/security" element={<SecurityPage />} />
                  <Route path="/enterprise" element={<EnterprisePage />} />
                  <Route path="/about" element={<ProtectedRoute><AboutPage /></ProtectedRoute>} />

                  {/* Sharing */}
                  <Route path="/share/:shareId" element={<SharedChatPage />} />
                  <Route path="/invite/:token" element={<AcceptInvitePage />} />

                  {/* Chat */}
                  <Route path="/chat" element={<ProtectedRoute><ChatPage key={currentUserId} /></ProtectedRoute>} />

                  {/* Media hub */}
                  <Route path="/media" element={<ProtectedRoute><MediaHubPage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/preview/:type" element={<ProtectedRoute><MediaPreviewPage /></ProtectedRoute>} />
                  <Route path="/template/:id" element={<ProtectedRoute><TemplatePreviewPage /></ProtectedRoute>} />

                  {/* Images */}
                  <Route path="/images" element={<ProtectedRoute><MediaHubPage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/images/studio" element={<ProtectedRoute><ImageStudioPage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/images/tools/inpaint" element={<ProtectedRoute><InpaintPage /></ProtectedRoute>} />
                  <Route path="/images/tools/clothes-changer" element={<ProtectedRoute><ClothesChangerPage /></ProtectedRoute>} />
                  <Route path="/images/tools/headshot" element={<ProtectedRoute><HeadshotPage /></ProtectedRoute>} />
                  <Route path="/images/tools/bg-remover" element={<ProtectedRoute><BgRemoverPage /></ProtectedRoute>} />
                  <Route path="/images/tools/face-swap" element={<ProtectedRoute><FaceSwapPage /></ProtectedRoute>} />
                  <Route path="/images/tools/relight" element={<ProtectedRoute><RelightPage /></ProtectedRoute>} />
                  <Route path="/images/tools/colorizer" element={<ProtectedRoute><ColorizerPage /></ProtectedRoute>} />
                  <Route path="/images/tools/character-swap" element={<ProtectedRoute><CharacterSwapPage /></ProtectedRoute>} />
                  <Route path="/images/tools/storyboard" element={<ProtectedRoute><StoryboardPage /></ProtectedRoute>} />
                  <Route path="/images/tools/sketch-to-image" element={<ProtectedRoute><SketchToImagePage /></ProtectedRoute>} />
                  <Route path="/images/tools/retouching" element={<ProtectedRoute><RetouchingPage /></ProtectedRoute>} />
                  <Route path="/images/tools/remover" element={<ProtectedRoute><RemoverPage /></ProtectedRoute>} />
                  <Route path="/images/tools/hair-changer" element={<ProtectedRoute><HairChangerPage /></ProtectedRoute>} />
                  <Route path="/images/tools/cartoon" element={<ProtectedRoute><CartoonPage /></ProtectedRoute>} />
                  <Route path="/images/tools/avatar-generator" element={<ProtectedRoute><AvatarGeneratorPage /></ProtectedRoute>} />
                  <Route path="/images/tools/product-photo" element={<ProtectedRoute><ProductPhotoPage /></ProtectedRoute>} />
                  <Route path="/images/tools/logo-generator" element={<ProtectedRoute><LogoGeneratorPage /></ProtectedRoute>} />
                  <Route path="/images/tools/perspective-correction" element={<ProtectedRoute><PerspectiveCorrectionPage /></ProtectedRoute>} />

                  {/* Videos */}
                  <Route path="/videos" element={<ProtectedRoute><MediaHubPage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/videos/studio" element={<ProtectedRoute><VideoStudioPage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/videos/tools/swap-characters" element={<ProtectedRoute><VideoSwapPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/upscale" element={<ProtectedRoute><VideoUpscalePage /></ProtectedRoute>} />
                  <Route path="/videos/tools/talking-photo" element={<ProtectedRoute><TalkingPhotoPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-extender" element={<ProtectedRoute><VideoExtenderPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/auto-caption" element={<ProtectedRoute><AutoCaptionPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/lip-sync" element={<ProtectedRoute><LipSyncPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-to-text" element={<ProtectedRoute><VideoToTextPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/green-screen" element={<ProtectedRoute><GreenScreenPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-colorizer" element={<ProtectedRoute><VideoColorizerPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-watermark" element={<ProtectedRoute><VideoWatermarkPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-bg-replacer" element={<ProtectedRoute><VideoBgReplacerPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-intro" element={<ProtectedRoute><VideoIntroPage /></ProtectedRoute>} />
                  <Route path="/videos/tools/video-denoise" element={<ProtectedRoute><VideoDenoisePage /></ProtectedRoute>} />
                  <Route path="/videos/tools/thumbnail-generator" element={<ProtectedRoute><ThumbnailGeneratorPage /></ProtectedRoute>} />

                  {/* Research */}
                  <Route path="/research/preview/:id" element={<ProtectedRoute><ResearchPreviewPage /></ProtectedRoute>} />
                  <Route path="/research/share/:token" element={<ResearchPreviewPage />} />

                  {/* Build (formerly /code) */}
                  <Route path="/code" element={<Navigate to="/build" replace />} />
                  <Route path="/code/workspace" element={<Navigate to="/build" replace />} />
                  <Route path="/code/preview/:projectId" element={<Navigate to="/build" replace />} />
                  <Route path="/build" element={<BuildHomePage key={currentUserId} />} />
                  <Route path="/build/:projectId" element={<ProtectedRoute><BuildWorkspacePage key={currentUserId} /></ProtectedRoute>} />
                  <Route path="/build/:projectId/domains" element={<ProtectedRoute><ProjectDomainsPage /></ProtectedRoute>} />
                  <Route path="/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />

                  {/* Settings */}
                  <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
                  <Route path="/settings/customization" element={<ProtectedRoute><CustomizationPage /></ProtectedRoute>} />
                  <Route path="/settings/ai-personalization" element={<ProtectedRoute><AIPersonalizationPage /></ProtectedRoute>} />
                  <Route path="/settings/profile" element={<ProtectedRoute><ProfileSettingsPage /></ProtectedRoute>} />
                  <Route path="/settings/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
                  <Route path="/billing/success" element={<BillingSuccessPage />} />
                  <Route path="/settings/referrals" element={<ProtectedRoute><ReferralsPage /></ProtectedRoute>} />
                  <Route path="/settings/language" element={<ProtectedRoute><LanguagePage /></ProtectedRoute>} />
                  <Route path="/settings/integrations" element={<ProtectedRoute><IntegrationsPage /></ProtectedRoute>} />
                  <Route path="/settings/memory" element={<ProtectedRoute><MemoryPage /></ProtectedRoute>} />
                  <Route path="/settings/skills" element={<ProtectedRoute><SkillsSettingsPage /></ProtectedRoute>} />
                  <Route path="/settings/skills/new" element={<ProtectedRoute><SkillsNewPage /></ProtectedRoute>} />
                  <Route path="/settings/change-email" element={<ProtectedRoute><ChangeEmailPage /></ProtectedRoute>} />
                  <Route path="/settings/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />
                  <Route path="/settings/delete-account" element={<ProtectedRoute><DeleteAccountPage /></ProtectedRoute>} />
                  <Route path="/settings/withdraw" element={<ProtectedRoute><WithdrawPage /></ProtectedRoute>} />
                  <Route path="/settings/notifications" element={<ProtectedRoute><NotificationSettingsPage /></ProtectedRoute>} />
                  <Route path="/settings/domains" element={<ProtectedRoute><DomainsSettingsPage /></ProtectedRoute>} />

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ErrorBoundary>
        </TooltipProvider>
      </QueryClientProvider>
    </TranslationWrapper>
  );
};

export default App;
