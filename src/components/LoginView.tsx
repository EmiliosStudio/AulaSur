import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, UserCheck, Cloud } from 'lucide-react';
import { CAMPUS_HERO_IMAGE, JuntaBrandMark } from './MoodleIcons';

interface LoginViewProps {
  centerName: string;
  province: string;
  onLogin: (username: string, password: string) => boolean;
  onOpenCloudSync: () => void;
  cloudConnected: boolean;
}

export function LoginView({
  centerName,
  province,
  onLogin,
  onOpenCloudSync,
  cloudConnected,
}: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Introduce tu usuario IdEA y tu contraseña para acceder.');
      return;
    }
    const success = onLogin(username, password);
    if (!success) {
      setError('Acceso inválido. Comprueba tu usuario y contraseña de Moodle Centros.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col">
      {/* Institutional top stripe */}
      <header className="bg-white border-b border-[#DEE2E6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <JuntaBrandMark />
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#495057] whitespace-nowrap">
              {province}
            </span>
            <button
              type="button"
              onClick={onOpenCloudSync}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border border-[#DEE2E6] bg-white text-[#1D2125] hover:bg-[#F8F9FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-[#007932]" aria-hidden="true" />
              <span>{cloudConnected ? 'Nube conectada' : 'Sincronización Nube'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main split login canvas */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-5xl w-full bg-white border border-[#DEE2E6] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
          {/* Left Institutional Malaga Campus Panel */}
          <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[520px] flex flex-col justify-end">
            {!imgFailed ? (
              <img
                src={CAMPUS_HERO_IMAGE}
                alt="Campus educativo en Málaga, Andalucía"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#007932] to-[#004A1F]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/15" />
            <div className="relative p-6 sm:p-8 text-white">
              <p className="text-xs font-medium text-emerald-200 mb-2">
                Consejería de Desarrollo Educativo · {centerName}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight mb-3 text-balance">
                Acceso Único Educación · Moodle Centros Málaga
              </h1>
              <p className="text-sm text-white/90 leading-relaxed max-w-md">
                Plataforma gratuita de enseñanza virtual para profesorado y alumnado. Gestiona tareas,
                cuestionarios autocalificables y aulas en tiempo real.
              </p>
            </div>
          </div>

          {/* Right Credentials Form */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <h2 className="font-display text-xl font-bold text-[#1D2125] mb-1">
                Iniciar sesión en el aula virtual
              </h2>
              <p className="text-sm text-[#495057]">
                Introduce tu usuario IdEA o cuenta asignada por el profesorado del centro.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="moodle-username"
                  className="block text-sm font-medium text-[#1D2125] mb-1.5"
                >
                  Nombre de usuario (IdEA)
                </label>
                <div className="relative">
                  <UserCheck
                    className="w-4 h-4 text-[#6C757D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="moodle-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Usuario IdEA"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#CED4DA] rounded-md bg-white text-[#1D2125] focus:outline-none focus:ring-2 focus:ring-[#007932]/30 focus:border-[#007932]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="moodle-password"
                  className="block text-sm font-medium text-[#1D2125] mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#6C757D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="moodle-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-[#CED4DA] rounded-md bg-white text-[#1D2125] focus:outline-none focus:ring-2 focus:ring-[#007932]/30 focus:border-[#007932]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#007932] hover:bg-[#005C25] text-white font-semibold text-sm rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Acceder a Moodle Centros</span>
              </button>
            </form>

          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-[#DEE2E6] py-3 px-6 text-center text-xs text-[#6C757D]">
        AulaSur · Entorno Educativo Libre inspirado en Moodle Centros Málaga · Junta de Andalucía
      </footer>
    </div>
  );
}
