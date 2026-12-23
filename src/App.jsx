'use client';

import React, { useState, useEffect, Suspense, useCallback } from 'react';
import Layout from './components/Layout';
import Toast from './components/Toast';
import ErrorBoundary from './components/ErrorBoundary';
import CallModal from './components/CallModal';
import { authAPI, callAPI, profileAPI } from './utils/api';
import { sanitizeProfile } from './utils/profileSanitizer';

const Hero = React.lazy(() => import('./sections/Hero'));
const Projects = React.lazy(() => import('./sections/Projects'));
const Blogs = React.lazy(() => import('./sections/Blogs'));
const Services = React.lazy(() => import('./sections/Services'));
const ProjectEstimator = React.lazy(() => import('./sections/ProjectEstimator'));
const About = React.lazy(() => import('./sections/About'));
const Contact = React.lazy(() => import('./sections/Contact'));
const AuthPortal = React.lazy(() => import('./components/AuthPortal'));
const Videos = React.lazy(() => import('./sections/Videos'));
const Certificates = React.lazy(() => import('./sections/Certificates'));
const Education = React.lazy(() => import('./sections/Education'));
const Testimonials = React.lazy(() => import('./sections/Testimonials'));
const Admin = React.lazy(() => import('./sections/Admin'));
const LiveChat = React.lazy(() => import('./components/admin/LiveChat'));
const UserChat = React.lazy(() => import('./components/UserChat'));
const NotFound = React.lazy(() => import('./sections/NotFound'));
const EmailVerificationStatus = React.lazy(() => import('./sections/EmailVerificationStatus'));
const Payment = React.lazy(() => import('./sections/Payment'));
const UserMessageCenter = React.lazy(() => import('./sections/UserMessageCenter'));
const HeroIntro = React.lazy(() => import('./components/HeroIntro'));

function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [showIntro, setShowIntro] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [estimation, setEstimation] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

  const [user, setUser] = useState({
    isLoggedIn: false,
    name: '',
    email: '',
    avatarUrl: '',
    role: '',
    _id: null,
  });

  const showAppToast = useCallback((message, type = 'success') => {
    setNotification({ show: true, message, type });
  }, []);

  const refreshProfileData = useCallback(async () => {
    try {
      const res = await profileAPI.getPublicProfile();
      setProfileData(res.success ? sanitizeProfile(res.data) : {});
    } catch {
      setProfileData({});
    }
  }, []);

  useEffect(() => {
    refreshProfileData();

    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const userId = params.get('_id');
    const name = params.get('name');
    const email = params.get('email');
    const avatarUrl = params.get('avatarUrl');
    const role = params.get('role');

    let handledUrlParams = false;

    if (token) {
      const userData = { name, email, avatarUrl, role, _id: userId };
      authAPI.saveSession(token, userData);
      setUser({
        isLoggedIn: true,
        name: name || '',
        email: email || '',
        avatarUrl: avatarUrl || '',
        role: role || 'user',
        _id: userId,
      });
      setActiveTab('contact');
      handledUrlParams = true;
    } else if (params.get('verificationSuccess')) {
      setActiveTab('email-verified');
      handledUrlParams = true;
    } else if (params.get('verificationError')) {
      setActiveTab('email-verification-failed');
      handledUrlParams = true;
    } else if (params.get('authError')) {
      showAppToast('Google sign-in failed. Please try again.', 'error');
      handledUrlParams = true;
    }

    if (handledUrlParams) {
      window.history.replaceState({}, document.title, window.location.pathname);
    } else {
      const session = authAPI.loadSession();
      if (session?.user) {
        setUser({
          isLoggedIn: true,
          name: session.user.name,
          email: session.user.email,
          avatarUrl: session.user.avatarUrl || '',
          role: session.user.role || '',
          _id: session.user._id || session.user.id,
        });
      }
    }
  }, [refreshProfileData, showAppToast]);

  useEffect(() => {
    if (!profileData) return;
    if (activeTab !== 'admin' && activeTab !== 'auth-portal' && activeTab !== 'live-chat') {
      refreshProfileData();
    }
  }, [activeTab, refreshProfileData]);

  // Global incoming Audio/Video Call listener for logged-in users & admin
  useEffect(() => {
    if (!user.isLoggedIn || incomingCall) return;
    const poll = async () => {
      try {
        const res = await callAPI.pollIncoming();
        if (res.success && res.data && res.data.status === 'ringing') {
          setIncomingCall((prev) => (prev?.id === res.data.id ? prev : res.data));
        }
      } catch {
        // ignore transient poll error
      }
    };
    const timer = setInterval(poll, 4000);
    return () => clearInterval(timer);
  }, [user.isLoggedIn, incomingCall]);

  if (showIntro || !profileData) {
    return (
      <Suspense fallback={null}>
        <HeroIntro onComplete={() => setShowIntro(false)} profile={profileData} />
      </Suspense>
    );
  }

  const renderSection = () => {
    const sectionVisible = (key) => profileData?.sectionVisibility?.[key] ?? true;

    switch (activeTab) {
      case 'home':
        return sectionVisible('hero') ? (
          <Hero setActiveTab={setActiveTab} profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'projects':
        return sectionVisible('projects') ? (
          <Projects profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'blogs':
        return sectionVisible('blogs') ? (
          <Blogs profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'services':
        return sectionVisible('services') ? (
          <Services profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'videos':
        return sectionVisible('videos') ? (
          <Videos profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'certificates':
        return sectionVisible('certificates') ? (
          <Certificates profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'education':
        return sectionVisible('education') ? (
          <Education profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'testimonials':
        return sectionVisible('testimonials') ? (
          <Testimonials profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'estimator':
        return sectionVisible('estimator') ? (
          <ProjectEstimator
            user={user}
            setActiveTab={setActiveTab}
            setEstimation={setEstimation}
            profile={profileData}
          />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'about':
        return sectionVisible('about') ? (
          <About profile={profileData} />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'contact':
        return sectionVisible('contact') ? (
          <Contact
            user={user}
            setUser={setUser}
            setActiveTab={setActiveTab}
            profile={profileData}
          />
        ) : (
          <NotFound setActiveTab={setActiveTab} />
        );
      case 'auth-portal':
        return (
          <AuthPortal
            onLoginSuccess={(userData) => {
              setUser(userData);
              setActiveTab('contact');
            }}
            onBackToHome={() => setActiveTab('home')}
          />
        );
      case 'admin':
        if (user.isLoggedIn && user.role === 'admin') {
          return (
            <Admin
              user={user}
              profile={profileData}
              refreshProfile={refreshProfileData}
              setProfileData={setProfileData}
              showToast={showAppToast}
            />
          );
        }
        return <NotFound setActiveTab={setActiveTab} />;
      case 'live-chat':
        if (!user.isLoggedIn) {
          return (
            <AuthPortal
              onLoginSuccess={(userData) => {
                setUser(userData);
                setActiveTab('live-chat');
              }}
              onBackToHome={() => setActiveTab('home')}
            />
          );
        }
        return user.role === 'admin' ? <LiveChat adminUser={user} /> : <UserChat user={user} />;
      case 'email-verified':
        return <EmailVerificationStatus status="success" setActiveTab={setActiveTab} />;
      case 'email-verification-failed':
        return <EmailVerificationStatus status="error" setActiveTab={setActiveTab} />;
      case 'payment':
        return <Payment profile={profileData} estimation={estimation} />;
      case 'my-messages':
        return user.isLoggedIn ? (
          <UserMessageCenter user={user} />
        ) : (
          <AuthPortal
            onLoginSuccess={(userData) => {
              setUser(userData);
              setActiveTab('contact');
            }}
            onBackToHome={() => setActiveTab('home')}
          />
        );
      default:
        return <NotFound setActiveTab={setActiveTab} />;
    }
  };

  return (
    <Layout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      user={user}
      profile={profileData}
      setUser={setUser}
    >
      <Suspense fallback={null}>
        <ErrorBoundary key={activeTab}>
          <div className="animate-fadeIn transition-all duration-300">{renderSection()}</div>
        </ErrorBoundary>
      </Suspense>
      {incomingCall && (
        <CallModal
          mode="incoming"
          callType={incomingCall.callType || 'audio'}
          incomingCall={incomingCall}
          onClose={() => setIncomingCall(null)}
        />
      )}
      {notification.show && (
        <Toast
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification({ show: false, message: '', type: 'success' })}
        />
      )}
    </Layout>
  );
}

export default App;
