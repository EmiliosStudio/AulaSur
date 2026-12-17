import React, { useState } from 'react';
import {
  Bell,
  Cloud,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { MoodleUser } from '../types/moodle';
import { JuntaBrandMark } from './MoodleIcons';

export type MainViewTab = 'dashboard' | 'courses' | 'calendar' | 'admin' | 'course-detail';

interface TopNavbarProps {
  currentUser: MoodleUser;
  activeTab: MainViewTab;
  onNavigate: (tab: MainViewTab) => void;
  editMode: boolean;
  onToggleEditMode: () => void;
  unreadNotifications: number;
  unreadMessages: number;
  onOpenNotifications: () => void;
  onOpenMessages: () => void;
  onOpenCloudSync: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  cloudConnected: boolean;
}

export function TopNavbar({
  currentUser,
  activeTab,
  onNavigate,
  editMode,
  onToggleEditMode,
  unreadNotifications,
  unreadMessages,
  onOpenNotifications,
  onOpenMessages,
  onOpenCloudSync,
  onOpenProfile,
  onLogout,
  cloudConnected,
}: TopNavbarProps) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = currentUser.role === 'admin' || currentUser.role === 'teacher';
  const initials = currentUser.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join('');

  const navItems: { id: MainViewTab; label: string; staffOnly?: boolean }[] = [
    { id: 'dashboard', label: 'Área personal' },
    { id: 'courses', label: 'Mis cursos' },
    { id: 'calendar', label: 'Calendario' },
    { id: 'admin', label: 'Administración', staffOnly: true },
  ];

  const visibleNavItems = navItems.filter((item) => !item.staffOnly || isStaff);

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#DEE2E6]">
      {/* Thin official Andalusian green accent line at top */}
      <div className="h-1 bg-[#007932] w-full" />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand + Mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-md text-[#495057] hover:bg-[#F4F6F8] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007932] rounded"
          >
            <JuntaBrandMark compact />
          </button>
        </div>

        {/* Zone 2: Clean single-line Moodle Boost Nav Links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {visibleNavItems.map((item) => {
            const isActive =
              activeTab === item.id || (activeTab === 'course-detail' && item.id === 'courses');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`h-14 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#007932] text-[#007932] font-semibold'
                    : 'border-transparent text-[#495057] hover:text-[#1D2125] hover:border-[#CED4DA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Moodle utility icons + Modo de edición + User Profile */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          {isStaff && (
            <button
              type="button"
              role="switch"
              aria-checked={editMode}
              onClick={onToggleEditMode}
              className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                editMode
                  ? 'bg-[#007932] text-white border-[#007932]'
                  : 'bg-white text-[#1D2125] border-[#CED4DA] hover:bg-[#F8F9FA]'
              }`}
            >
              <span>Modo de edición</span>
              <span
                className={`w-2 h-2 rounded-full ${
                  editMode ? 'bg-emerald-200' : 'bg-[#ADB5BD]'
                }`}
                aria-hidden="true"
              />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCloudSync}
            aria-label="Sincronización en tiempo real"
            title="Sincronización en tiempo real"
            className="p-2 rounded-md text-[#495057] hover:bg-[#F4F6F8] hover:text-[#007932] transition-colors relative cursor-pointer"
          >
            <Cloud
              className={`w-4 h-4 ${cloudConnected ? 'text-[#007932]' : 'text-[#495057]'}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Notificaciones (${unreadNotifications})`}
            className="p-2 rounded-md text-[#495057] hover:bg-[#F4F6F8] hover:text-[#1D2125] transition-colors relative cursor-pointer"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMessages}
            aria-label={`Mensajería (${unreadMessages})`}
            className="p-2 rounded-md text-[#495057] hover:bg-[#F4F6F8] hover:text-[#1D2125] transition-colors relative cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            {unreadMessages > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#007932] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadMessages}
              </span>
            )}
          </button>

          {/* Profile dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-label={`Menú de usuario de ${currentUser.fullName}`}
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-md hover:bg-[#F4F6F8] transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#007932] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials || 'US'}
              </span>
              <span className="hidden lg:inline text-xs font-medium text-[#1D2125] max-w-[130px] truncate">
                {currentUser.username}
              </span>
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-[#DEE2E6] rounded-lg shadow-md py-1.5 z-40">
                <div className="px-4 py-2.5 border-b border-[#E9ECEF]">
                  <p className="text-sm font-semibold text-[#1D2125] truncate">
                    {currentUser.fullName}
                  </p>
                  <p className="text-xs text-[#6C757D] truncate">
                    {currentUser.username} ·{' '}
                    {currentUser.role === 'admin'
                      ? 'Gestor / Profesorado'
                      : currentUser.role === 'teacher'
                      ? 'Profesorado'
                      : 'Alumnado'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenProfile();
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#1D2125] hover:bg-[#F4F6F8] flex items-center gap-2.5 cursor-pointer"
                >
                  <UserIcon className="w-4 h-4 text-[#495057]" aria-hidden="true" />
                  <span>Perfil y preferencias</span>
                </button>
                {isStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onNavigate('admin');
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-[#1D2125] hover:bg-[#F4F6F8] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-[#495057]" aria-hidden="true" />
                    <span>Administración del sitio</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onOpenCloudSync();
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#1D2125] hover:bg-[#F4F6F8] flex items-center gap-2.5 cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-[#007932]" aria-hidden="true" />
                  <span>Sincronización y JSON</span>
                </button>
                <div className="my-1 border-t border-[#E9ECEF]" />
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-[#DC2626] hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden bg-white border-t border-[#DEE2E6] px-4 py-3 space-y-1"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate(item.id);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer ${
                  isActive
                    ? 'bg-[#E8F5EE] text-[#007932] font-semibold'
                    : 'text-[#1D2125] hover:bg-[#F4F6F8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {isStaff && (
            <button
              type="button"
              onClick={() => {
                onToggleEditMode();
                setMobileMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-md text-sm font-medium text-[#1D2125] hover:bg-[#F4F6F8] cursor-pointer"
            >
              {editMode ? 'Desactivar modo de edición' : 'Activar modo de edición'}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
