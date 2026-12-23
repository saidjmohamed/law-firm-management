'use client';

import React, { Component, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { AppShell } from '@/components/app-shell';
import { Dashboard } from '@/components/dashboard';
import { RepresentedParties } from '@/components/represented-parties';
import { Cases } from '@/components/cases';
import { CourtsManager } from '@/components/courts';
import { Lawyers } from '@/components/lawyers';
import { PaymentsManager } from '@/components/payments';
import { BackupManager } from '@/components/backup';
import { SettingsManager } from '@/components/settings';
import { TasksManager } from '@/components/tasks';
import { Sessions } from '@/components/sessions';
import { CalendarView } from '@/components/calendar';
import { DelaysManager } from '@/components/delays';
import { ArchivesManager } from '@/components/archives';
import { Converter } from '@/components/converter';
import { Loader2, AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('App ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div dir="rtl" className="min-h-screen flex items-center justify-center bg-background text-foreground p-6 font-sans">
          <div className="bg-card border border-border rounded-2xl shadow-2xl p-8 max-w-lg w-full text-center space-y-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 mb-2">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-foreground">حدث خطأ غير متوقع في التطبيق</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {this.state.error?.message || 'تم اعتراض خطأ في واجهة المستخدم. نرجو المحاولة مرة أخرى أو تحديث الصفحة.'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={this.handleReset}
                className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl transition-all shadow-md flex items-center gap-2 text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-secondary hover:bg-accent text-secondary-foreground font-semibold rounded-xl transition-all text-sm"
              >
                تحديث الصفحة
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function LoadingScreen() {
  return (
    <div dir="rtl" className="min-h-screen flex items-center justify-center bg-background text-foreground font-sans">
      <div className="flex flex-col items-center space-y-4">
        <div className="relative">
          <Loader2 className="w-12 h-12 text-primary animate-spin" />
        </div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          جاري تحميل منظومة إدارة مكتب المحاماة...
        </p>
      </div>
    </div>
  );
}

function AppContent() {
  const { activeSection } = useAppStore();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeSection]);

  const renderactiveSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <Dashboard />;
      case 'cases':
        return <Cases key="cases" />;
      case 'complaints':
        return <Cases key="complaints" preset="complaints" />;
      case 'sessions-delays':
        return <CalendarView key="sessions-delays" initialTab="deadlines" />;
      case 'represented-parties':
        return <RepresentedParties />;
      case 'sessions':
        return <Sessions />;
      case 'courts':
        return <CourtsManager />;
      case 'lawyers':
        return <Lawyers />;
      case 'payments':
        return <PaymentsManager />;
      case 'tasks':
        return <TasksManager />;
      case 'calendar':
        return <CalendarView />;
      case 'delays':
        return <DelaysManager />;
      case 'archives':
        return <ArchivesManager />;
      case 'converter':
        return <Converter />;
      case 'backup':
        return <BackupManager />;
      case 'settings':
        return <SettingsManager />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <AppShell>
      <div className="w-full">
        {renderactiveSection()}
      </div>
    </AppShell>
  );
}

export default function MainPage() {
  return (
    <ErrorBoundary>
      <React.Suspense fallback={<LoadingScreen />}>
        <AppContent />
      </React.Suspense>
    </ErrorBoundary>
  );
}
