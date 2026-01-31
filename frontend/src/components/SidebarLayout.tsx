'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Clock, Send, ChevronDown } from 'lucide-react';
import { emailAPI } from '@/lib/api';

interface SidebarLayoutProps {
  children: React.ReactNode;
  onCompose?: () => void;
}

interface Stats {
  scheduled_count: string;
  sent_count: string;
  failed_count: string;
  total_count: string;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({ children, onCompose }) => {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [stats, setStats] = useState<Stats>({ scheduled_count: '0', sent_count: '0', failed_count: '0', total_count: '0' });
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await emailAPI.getEmailStats();
        setStats(data);
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 3000); // Refresh every 3 seconds
    return () => clearInterval(interval);
  }, []);

  const navigation = [
    { name: 'Scheduled', href: '/dashboard', icon: Clock, count: parseInt(stats.scheduled_count) || 0 },
    { name: 'Sent', href: '/dashboard/sent', icon: Send, count: parseInt(stats.sent_count) || 0 },
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Logo */}
        <div className="p-6">
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'monospace' }}>ONB</h1>
        </div>

        {/* User Profile */}
        <div className="px-4 pb-4 relative">
          <div className="flex items-center space-x-3 p-3 rounded-lg bg-gray-50">
            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
              <span className="text-sm font-medium text-gray-700">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{user?.name || 'User'}</p>
              <p className="text-xs text-gray-500 truncate">{user?.email}</p>
            </div>
            <button 
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              className="text-gray-400 hover:text-gray-600"
            >
              <ChevronDown size={16} />
            </button>
          </div>

          {/* Profile Dropdown */}
          {showProfileDropdown && (
            <div className="absolute left-4 right-4 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg py-2 z-50">
              <div className="px-4 py-2 border-b border-gray-100">
                <p className="text-sm font-medium text-gray-900">{user?.name || 'User'}</p>
                <p className="text-xs text-gray-500">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  logout();
                  setShowProfileDropdown(false);
                }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Compose Button */}
        <div className="px-4 pb-6">
          {onCompose ? (
            <button
              onClick={onCompose}
              className="w-full flex items-center justify-center px-4 py-3 border border-green-600 text-green-600 rounded-full hover:bg-green-50 transition-colors font-medium"
            >
              Compose
            </button>
          ) : (
            <Link
              href="/dashboard"
              className="w-full flex items-center justify-center px-4 py-3 border border-green-600 text-green-600 rounded-full hover:bg-green-50 transition-colors font-medium"
            >
              Compose
            </Link>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 space-y-1">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            CORE
          </div>
          {navigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-green-50 text-green-700'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <item.icon size={18} />
                  <span className="font-medium">{item.name}</span>
                </div>
                {item.count !== undefined && (
                  <span className="text-sm text-gray-500">{item.count}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Logout Button */}
        <div className="p-4 border-t border-gray-200">
          <button
            onClick={logout}
            className="w-full px-4 py-2 text-sm text-gray-700 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  );
};
