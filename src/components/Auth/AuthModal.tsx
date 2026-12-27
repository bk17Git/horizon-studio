import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { X } from 'lucide-react';
import { AuthForm } from './AuthForm';

export const AuthModal: React.FC = () => {
  const navigate = useNavigate();
  const { showAuthModal, closeAuthModal } = useAuth();

  if (!showAuthModal) return null;

  return (
    <div
      onClick={closeAuthModal}
      className="horizon-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
    >
      <div
        data-modal="auth"
        onClick={(e) => e.stopPropagation()}
        className="horizon-modal-card relative w-full max-w-md rounded-[2rem] border shadow-morfy p-6 sm:p-7 max-h-[92vh] overflow-y-auto bg-white dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] text-[#1f1e24] dark:text-[#f5f2fa]"
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        <AuthForm
          onNavigateLegal={closeAuthModal}
          onSuccess={(returnTo) => {
            if (returnTo && returnTo !== '/' && returnTo !== window.location.pathname) {
              navigate(returnTo);
            }
          }}
        />
      </div>
    </div>
  );
};
