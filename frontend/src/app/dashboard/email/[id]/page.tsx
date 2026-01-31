'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { SidebarLayout } from '@/components/SidebarLayout';
import { emailAPI } from '@/lib/api';
import { format } from 'date-fns';
import { ArrowLeft, Star, Archive, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function EmailDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const [email, setEmail] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarred, setIsStarred] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user && params.id) {
      loadEmail();
    }
  }, [user, params.id]);

  const loadEmail = async () => {
    setIsLoading(true);
    try {
      // For now, we'll fetch from scheduled or sent emails
      const scheduled = await emailAPI.getScheduledEmails();
      const sent = await emailAPI.getSentEmails();
      const allEmails = [...scheduled.emails, ...sent.emails];
      const foundEmail = allEmails.find((e: any) => e.id === parseInt(params.id as string));
      
      if (foundEmail) {
        setEmail(foundEmail);
      } else {
        toast.error('Email not found');
        router.push('/dashboard');
      }
    } catch (error) {
      console.error('Failed to load email:', error);
      toast.error('Failed to load email');
      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this email?')) {
      return;
    }

    try {
      await emailAPI.deleteEmail(email.id);
      toast.success('Email deleted successfully');
      router.push('/dashboard');
    } catch (error) {
      console.error('Failed to delete email:', error);
      toast.error('Failed to delete email');
    }
  };

  const handleArchive = () => {
    toast('Archive feature coming soon', {
      icon: 'ℹ️',
    });
  };

  const handleToggleStar = () => {
    setIsStarred(!isStarred);
    toast.success(isStarred ? 'Removed from starred' : 'Added to starred');
  };

  if (loading || !user || isLoading) {
    return (
      <SidebarLayout>
        <div className="flex items-center justify-center h-full">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
        </div>
      </SidebarLayout>
    );
  }

  if (!email) {
    return (
      <SidebarLayout>
        <div className="flex items-center justify-center h-full">
          <p className="text-gray-500">Email not found</p>
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="h-full flex flex-col bg-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => router.back()}
              className="text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-xl font-semibold text-gray-900 truncate max-w-2xl">
              {email.subject}
            </h1>
          </div>
          <div className="flex items-center space-x-2">
            <button 
              onClick={handleToggleStar}
              className={`p-2 hover:bg-gray-50 rounded-lg transition-colors ${
                isStarred ? 'text-yellow-500' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Star size={20} fill={isStarred ? 'currentColor' : 'none'} />
            </button>
            <button 
              onClick={handleArchive}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg"
            >
              <Archive size={20} />
            </button>
            <button 
              onClick={handleDelete}
              className="p-2 text-gray-600 hover:text-red-600 hover:bg-gray-50 rounded-lg"
            >
              <Trash2 size={20} />
            </button>
          </div>
        </div>

        {/* Email Content */}
        <div className="flex-1 overflow-auto p-6">
          <div className="max-w-4xl mx-auto">
            {/* Sender Info */}
            <div className="flex items-start space-x-4 mb-6">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <span className="text-lg font-semibold text-green-700">
                  {email.sender_email?.charAt(0).toUpperCase() || 'S'}
                </span>
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {email.sender_email || 'Sender'}
                    </p>
                    <p className="text-xs text-gray-500">&lt;{email.sender_email}&gt;</p>
                  </div>
                  <span className="text-sm text-gray-500">
                    {(() => {
                      try {
                        if (email.sent_at) {
                          const dateStr = typeof email.sent_at === 'string'
                            ? email.sent_at.replace(' ', 'T') + (email.sent_at.includes('Z') ? '' : 'Z')
                            : email.sent_at;
                          const date = new Date(dateStr);
                          return !isNaN(date.getTime()) ? format(date, 'MMM d, h:mm a') : 'N/A';
                        } else if (email.scheduled_time) {
                          const dateStr = typeof email.scheduled_time === 'string'
                            ? email.scheduled_time.replace(' ', 'T') + (email.scheduled_time.includes('Z') ? '' : 'Z')
                            : email.scheduled_time;
                          const date = new Date(dateStr);
                          return !isNaN(date.getTime()) ? format(date, 'MMM d, h:mm a') : 'N/A';
                        }
                        return 'N/A';
                      } catch {
                        return 'N/A';
                      }
                    })()}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  to {email.recipient_email}
                </p>
              </div>
            </div>

            {/* Status Badge */}
            <div className="mb-6">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                  email.status === 'sent'
                    ? 'bg-green-100 text-green-800'
                    : email.status === 'scheduled'
                    ? 'bg-yellow-100 text-yellow-800'
                    : email.status === 'failed'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-gray-100 text-gray-800'
                }`}
              >
                {email.status === 'sent' ? 'Sent' : email.status === 'scheduled' ? 'Scheduled' : email.status || 'Unknown'}
              </span>
            </div>

            {/* Email Body */}
            <div className="prose prose-sm max-w-none">
              <div
                dangerouslySetInnerHTML={{
                  __html: email.body || '<p>No content available</p>',
                }}
                className="text-gray-900"
              />
            </div>

            {/* Metadata */}
            <div className="mt-8 pt-6 border-t border-gray-200">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-gray-500">Recipient</dt>
                  <dd className="text-gray-900 font-medium">{email.recipient_email}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Status</dt>
                  <dd className="text-gray-900 font-medium capitalize">{email.status}</dd>
                </div>
                {email.scheduled_time && (() => {
                  try {
                    const dateStr = typeof email.scheduled_time === 'string'
                      ? email.scheduled_time.replace(' ', 'T') + (email.scheduled_time.includes('Z') ? '' : 'Z')
                      : email.scheduled_time;
                    const date = new Date(dateStr);
                    return !isNaN(date.getTime()) ? (
                      <div>
                        <dt className="text-gray-500">Scheduled Time</dt>
                        <dd className="text-gray-900 font-medium">
                          {format(date, 'MMM dd, yyyy hh:mm a')}
                        </dd>
                      </div>
                    ) : null;
                  } catch {
                    return null;
                  }
                })()}
                {email.sent_at && (() => {
                  try {
                    const dateStr = typeof email.sent_at === 'string'
                      ? email.sent_at.replace(' ', 'T') + (email.sent_at.includes('Z') ? '' : 'Z')
                      : email.sent_at;
                    const date = new Date(dateStr);
                    return !isNaN(date.getTime()) ? (
                      <div>
                        <dt className="text-gray-500">Sent Time</dt>
                        <dd className="text-gray-900 font-medium">
                          {format(date, 'MMM dd, yyyy hh:mm a')}
                        </dd>
                      </div>
                    ) : null;
                  } catch {
                    return null;
                  }
                })()}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </SidebarLayout>
  );
}
