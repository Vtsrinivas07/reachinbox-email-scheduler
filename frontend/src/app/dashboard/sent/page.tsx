'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { SidebarLayout } from '@/components/SidebarLayout';
import { emailAPI } from '@/lib/api';
import { format } from 'date-fns';
import { Search, Filter, RefreshCw, Archive, ArchiveRestore, X, Star } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SentEmailsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [emails, setEmails] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    recipient: '',
    startDate: '',
    endDate: '',
    archived: false,
  });

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  const loadEmails = async () => {
    setIsLoading(true);
    try {
      const filterParams: any = {};
      if (filters.status) filterParams.status = filters.status;
      if (filters.recipient) filterParams.recipient = filters.recipient;
      if (filters.startDate) filterParams.startDate = filters.startDate;
      if (filters.endDate) filterParams.endDate = filters.endDate;
      // Pass archived='true' to show ALL emails (including archived)
      // Don't pass it to show only non-archived emails
      if (filters.archived) {
        filterParams.archived = 'true';
      }
      
      const data = await emailAPI.getSentEmails(filterParams);
      setEmails(data.emails || []);
    } catch (error) {
      console.error('Failed to load emails:', error);
      toast.error('Failed to load emails');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadEmails();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleRefresh = async () => {
    toast.loading('Refreshing...');
    await loadEmails();
    toast.dismiss();
    toast.success('Refreshed!');
  };

  const handleCompose = () => {
    router.push('/dashboard');
  };

  const handleFilter = () => {
    setShowFilters(!showFilters);
  };

  const applyFilters = () => {
    loadEmails();
    setShowFilters(false);
  };

  const clearFilters = () => {
    setFilters({
      status: '',
      recipient: '',
      startDate: '',
      endDate: '',
      archived: false,
    });
    setTimeout(() => loadEmails(), 0);
  };

  const handleArchive = async (emailId: number, archived: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await emailAPI.archiveEmail(emailId, archived);
      toast.success(archived ? 'Email archived' : 'Email unarchived');
      loadEmails();
    } catch (error) {
      toast.error('Failed to archive email');
    }
  };

  const handleStar = async (emailId: number, starred: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await emailAPI.starEmail(emailId, starred);
      loadEmails();
    } catch (error) {
      toast.error('Failed to star email');
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <SidebarLayout onCompose={handleCompose}>
      <div className="h-full flex flex-col bg-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex-1 max-w-xl">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-gray-50 border-0 rounded-lg focus:ring-2 focus:ring-green-500 focus:bg-white transition-all text-gray-900 placeholder-gray-400"
              />
            </div>
          </div>
          <div className="flex items-center space-x-3 ml-4">
            <button
              onClick={handleFilter}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
              title="Filter emails"
            >
              <Filter size={20} />
            </button>
            <button
              onClick={handleRefresh}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
              title="Refresh"
            >
              <RefreshCw size={20} />
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-900">Filters</h3>
              <button onClick={() => setShowFilters(false)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500"
                >
                  <option value="">All</option>
                  <option value="sent">Sent</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Recipient</label>
                <input
                  type="text"
                  placeholder="Search by email"
                  value={filters.recipient}
                  onChange={(e) => setFilters({ ...filters, recipient: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>
            <div className="flex items-center space-x-3 mt-4">
              <button
                onClick={applyFilters}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium"
              >
                Apply Filters
              </button>
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
              >
                Clear
              </button>
              <label className="flex items-center space-x-2 ml-auto">
                <input
                  type="checkbox"
                  checked={filters.archived}
                  onChange={(e) => setFilters({ ...filters, archived: e.target.checked })}
                  className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                />
                <span className="text-sm text-gray-700">Show archived</span>
              </label>
            </div>
          </div>
        )}

        {/* Email List */}
        <div className="flex-1 overflow-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            </div>
          ) : (() => {
              const filteredEmails = emails.filter(
                (email) =>
                  email.recipient_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  email.subject?.toLowerCase().includes(searchQuery.toLowerCase())
              );
              
              if (emails.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                    <p className="text-lg font-medium">No sent emails</p>
                    <p className="text-sm mt-2">Emails you send will appear here</p>
                  </div>
                );
              }
              
              if (filteredEmails.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                    <p className="text-lg font-medium">No emails found</p>
                    <p className="text-sm mt-2">Try a different search term</p>
                  </div>
                );
              }
              
              return (
                <div className="divide-y divide-gray-100">
                  {filteredEmails.map((email) => (
                  <div
                    key={email.id}
                    className="px-6 py-4 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => router.push(`/dashboard/email/${email.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3 mb-1">
                          <span className="text-sm font-medium text-gray-900">
                            To: {email.recipient_email}
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                            Sent
                          </span>
                          {email.archived && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                              Archived
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-gray-900 font-medium mb-1 truncate">
                          {email.subject}
                        </div>
                        <div className="text-sm text-gray-500 truncate">
                          {email.body?.substring(0, 100)}...
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="text-right mr-2">
                          {email.sent_at && (() => {
                            try {
                              // PostgreSQL returns: "2026-01-31 04:53:00" (UTC time)
                              // Convert to ISO format and mark as UTC, browser will convert to local
                              const dateStr = email.sent_at.toString().replace(' ', 'T') + 'Z';
                              const date = new Date(dateStr);
                              
                              if (!isNaN(date.getTime())) {
                                return (
                                  <div className="text-xs text-gray-500">
                                    {format(date, 'MMM d, h:mm a')}
                                  </div>
                                );
                              }
                              return null;
                            } catch {
                              return null;
                            }
                          })()}
                        </div>
                        <button
                          onClick={(e) => handleStar(email.id, !email.starred, e)}
                          className={`p-2 rounded transition-colors ${
                            email.starred 
                              ? 'text-yellow-500 hover:text-yellow-600' 
                              : 'text-gray-300 hover:text-gray-400'
                          }`}
                          title={email.starred ? 'Unstar' : 'Star'}
                        >
                          <Star size={18} fill={email.starred ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          onClick={(e) => handleArchive(email.id, !email.archived, e)}
                          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                          title={email.archived ? 'Unarchive' : 'Archive'}
                        >
                          {email.archived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
              );
            })()
          }
        </div>
      </div>
    </SidebarLayout>
  );
}
