'use client';

import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { emailAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import { Upload, X, Clock, ChevronDown, Paperclip } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface ComposeEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ComposeEmailModalNew: React.FC<ComposeEmailModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    to: '',
    subject: '',
    body: '',
    bodyHtml: '',
    startTime: '',
    delayBetweenEmails: 2,
    hourlyLimit: 50,
  });
  const [emailChips, setEmailChips] = useState<string[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [emailCount, setEmailCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [showSendLater, setShowSendLater] = useState(false);
  const [showUploadList, setShowUploadList] = useState(false);
  const [isFormattedMode, setIsFormattedMode] = useState(false);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  // Set default start time to 2 minutes from now when modal opens
  React.useEffect(() => {
    if (isOpen) {
      const defaultTime = new Date();
      defaultTime.setMinutes(defaultTime.getMinutes() + 2);
      const year = defaultTime.getFullYear();
      const month = String(defaultTime.getMonth() + 1).padStart(2, '0');
      const day = String(defaultTime.getDate()).padStart(2, '0');
      const hours = String(defaultTime.getHours()).padStart(2, '0');
      const minutes = String(defaultTime.getMinutes()).padStart(2, '0');
      const localTimeString = `${year}-${month}-${day}T${hours}:${minutes}`;
      setFormData(prev => ({ 
        ...prev, 
        startTime: localTimeString
      }));
    }
  }, [isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        const emails = content
          .split(/[\r\n,]+/)
          .map((line) => line.trim())
          .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
        setEmailCount(emails.length);
      };
      reader.readAsText(selectedFile);
    }
  };

  const handleEmailInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      addEmailChip();
    } else if (e.key === 'Backspace' && currentInput === '' && emailChips.length > 0) {
      removeEmailChip(emailChips.length - 1);
    }
  };

  const addEmailChip = () => {
    const email = currentInput.trim().replace(/[,;]/g, '');
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (!emailChips.includes(email)) {
        setEmailChips([...emailChips, email]);
        setFormData({ ...formData, to: [...emailChips, email].join(',') });
      }
      setCurrentInput('');
    } else if (email) {
      toast.error('Invalid email address');
    }
  };

  const removeEmailChip = (index: number) => {
    const newChips = emailChips.filter((_, i) => i !== index);
    setEmailChips(newChips);
    setFormData({ ...formData, to: newChips.join(',') });
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const totalSize = [...attachments, ...selectedFiles].reduce((sum, f) => sum + f.size, 0);
    
    // Limit to 10MB total
    if (totalSize > 10 * 1024 * 1024) {
      toast.error('Total attachment size cannot exceed 10MB');
      return;
    }
    
    if (attachments.length + selectedFiles.length > 10) {
      toast.error('Maximum 10 attachments allowed');
      return;
    }
    
    setAttachments([...attachments, ...selectedFiles]);
  };

  const removeAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const applyFormat = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    bodyRef.current?.focus();
  };

  const handleBodyInput = () => {
    if (bodyRef.current) {
      const html = bodyRef.current.innerHTML;
      const text = bodyRef.current.innerText;
      setFormData({ ...formData, body: text, bodyHtml: html });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!showUploadList && emailChips.length === 0 && !currentInput.trim()) {
      toast.error('Please enter recipient email address');
      return;
    }

    // Add current input if any
    if (currentInput.trim()) {
      addEmailChip();
    }

    if (showUploadList && !file) {
      toast.error('Please upload a recipients file');
      return;
    }

    if (!formData.subject || !formData.body) {
      toast.error('Please fill in subject and body');
      return;
    }

    if (!formData.startTime) {
      toast.error('Please select a send time');
      return;
    }

    setIsLoading(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('subject', formData.subject);
      formDataToSend.append('body', formData.body);
      if (formData.bodyHtml) {
        formDataToSend.append('bodyHtml', formData.bodyHtml);
      }
      formDataToSend.append('startTime', formData.startTime);
      formDataToSend.append('delayBetweenEmails', formData.delayBetweenEmails.toString());
      formDataToSend.append('hourlyLimit', formData.hourlyLimit.toString());
      
      if (showUploadList && file) {
        formDataToSend.append('recipients', file);
      } else {
        formDataToSend.append('to', [...emailChips, currentInput.trim()].filter(Boolean).join(','));
      }
      
      // Add attachments
      attachments.forEach((attachment) => {
        formDataToSend.append('attachments', attachment);
      });

      const response = await emailAPI.scheduleEmailsWithFormData(formDataToSend);

      toast.success(`Successfully scheduled ${response.totalEmails} emails!`);
      onClose();
      onSuccess();
      
      // Reset form
      setFormData({
        to: '',
        subject: '',
        body: '',
        bodyHtml: '',
        startTime: '',
        delayBetweenEmails: 5,
        hourlyLimit: 200,
      });
      setEmailChips([]);
      setCurrentInput('');
      setFile(null);
      setAttachments([]);
      setEmailCount(0);
      setShowSendLater(false);
      setShowUploadList(false);
      setIsFormattedMode(false);
      if (bodyRef.current) {
        bodyRef.current.innerHTML = '';
      }
    } catch (error: any) {
      console.error('Failed to schedule emails:', error);
      toast.error(error.response?.data?.error || 'Failed to schedule emails');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="fixed inset-0 bg-black bg-opacity-30 transition-opacity" onClick={onClose} />
        
        <div className="relative bg-white rounded-lg shadow-xl w-full max-w-2xl">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-900">Compose New Email</h2>
            <div className="flex items-center space-x-3">
              <label className="text-gray-400 hover:text-gray-600 cursor-pointer">
                <Paperclip size={20} />
                <input
                  type="file"
                  multiple
                  onChange={handleAttachmentChange}
                  className="hidden"
                  accept="*/*"
                />
              </label>
              <button 
                onClick={() => setShowSendLater(!showSendLater)}
                className="text-gray-400 hover:text-gray-600"
              >
                <Clock size={20} />
              </button>
              <Button
                onClick={handleSubmit}
                isLoading={isLoading}
                className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg"
              >
                {showSendLater ? 'Send Later' : 'Send'}
              </Button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* From Field */}
            <div className="flex items-center space-x-3 pb-3 border-b border-gray-100">
              <label className="text-sm text-gray-600 w-16">From</label>
              <div className="flex-1 flex items-center">
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="flex-1 text-sm text-gray-900 bg-gray-50 px-3 py-2 rounded border-0"
                />
                <ChevronDown size={16} className="ml-2 text-gray-400" />
              </div>
            </div>

            {/* To Field */}
            <div className="flex items-start space-x-3 pb-3 border-b border-gray-100">
              <label className="text-sm text-gray-600 w-16 pt-2">To</label>
              <div className="flex-1">
                {showUploadList ? (
                  <div className="flex items-center justify-between">
                    {file ? (
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-700">{file.name}</span>
                        <span className="text-xs text-gray-500">({emailCount} emails)</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFile(null);
                            setEmailCount(0);
                          }}
                          className="text-red-500 hover:text-red-700"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <label className="text-sm text-gray-500 cursor-pointer">
                        Click to upload recipient list
                        <input
                          type="file"
                          accept=".csv,.txt"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 items-center">
                    {emailChips.slice(0, 3).map((email, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-3 py-1 rounded-full text-sm border-2 border-green-500 text-gray-900 bg-white"
                      >
                        {email}
                        <button
                          type="button"
                          onClick={() => removeEmailChip(index)}
                          className="ml-2 text-gray-500 hover:text-gray-700"
                        >
                          <X size={14} />
                        </button>
                      </span>
                    ))}
                    {emailChips.length > 3 && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm border-2 border-green-500 text-gray-900 bg-white">
                        +{emailChips.length - 3}
                      </span>
                    )}
                    <input
                      type="text"
                      placeholder={emailChips.length === 0 ? "recipient@example.com (separate multiple with commas)" : "Add more..."}
                      value={currentInput}
                      onChange={(e) => setCurrentInput(e.target.value)}
                      onKeyDown={handleEmailInputKeyDown}
                      onBlur={addEmailChip}
                      className="flex-1 min-w-[200px] text-sm text-gray-900 placeholder-gray-400 border-0 focus:ring-0 focus:outline-none px-2 py-1"
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowUploadList(!showUploadList)}
                className="text-sm text-green-600 hover:text-green-700 flex items-center space-x-1"
              >
                <Upload size={16} />
                <span>{showUploadList ? 'Single' : 'Upload List'}</span>
              </button>
            </div>

            {/* Subject */}
            <div className="flex items-center space-x-3 pb-3 border-b border-gray-100">
              <label className="text-sm text-gray-600 w-16">Subject</label>
              <input
                type="text"
                placeholder="Subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="flex-1 text-sm text-gray-900 placeholder-gray-400 border-0 focus:ring-0 focus:outline-none px-2 py-1"
              />
            </div>

            {/* Delay and Hourly Limit */}
            <div className="flex items-center space-x-6 pb-3 border-b border-gray-100">
              <div className="flex items-center space-x-3">
                <label className="text-sm text-gray-600">Delay between 2 emails</label>
                <input
                  type="number"
                  min="0"
                  value={formData.delayBetweenEmails}
                  onChange={(e) => setFormData({ ...formData, delayBetweenEmails: parseInt(e.target.value) })}
                  className="w-20 text-sm text-gray-900 bg-white border border-gray-300 rounded-md px-3 py-2 focus:border-green-500 focus:ring-1 focus:ring-green-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center space-x-3">
                <label className="text-sm text-gray-600">Hourly Limit</label>
                <input
                  type="number"
                  min="1"
                  value={formData.hourlyLimit}
                  onChange={(e) => setFormData({ ...formData, hourlyLimit: parseInt(e.target.value) })}
                  className="w-20 text-sm text-gray-900 bg-white border border-gray-300 rounded-md px-3 py-2 focus:border-green-500 focus:ring-1 focus:ring-green-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Body */}
            <div className="min-h-[200px]">
              {isFormattedMode ? (
                <div
                  ref={bodyRef}
                  contentEditable
                  onInput={handleBodyInput}
                  className="w-full h-full min-h-[200px] text-sm text-gray-900 placeholder-gray-400 border-0 focus:ring-0 focus:outline-none resize-none px-2 py-2"
                  style={{ whiteSpace: 'pre-wrap' }}
                />
              ) : (
                <textarea
                  placeholder="Type Your Reply..."
                  value={formData.body}
                  onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                  className="w-full h-full min-h-[200px] text-sm text-gray-900 placeholder-gray-400 border-0 focus:ring-0 focus:outline-none resize-none px-2 py-2"
                />
              )}
            </div>

            {/* Attachments Display */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                {attachments.map((attachment, index) => (
                  <div key={index} className="flex items-center space-x-2 px-3 py-2 bg-gray-100 rounded-lg text-sm">
                    <Paperclip size={14} className="text-gray-600" />
                    <span className="text-gray-700">{attachment.name}</span>
                    <span className="text-gray-500 text-xs">({(attachment.size / 1024).toFixed(1)}KB)</span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(index)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Formatting Toolbar */}
            <div className="flex items-center space-x-4 pt-4 border-t border-gray-100">
              <button 
                type="button" 
                onClick={() => {
                  setIsFormattedMode(!isFormattedMode);
                  if (!isFormattedMode && bodyRef.current && formData.body) {
                    bodyRef.current.innerText = formData.body;
                  }
                }}
                className={`text-gray-400 hover:text-gray-600 ${isFormattedMode ? 'text-green-600' : ''}`}
                title="Toggle formatting mode"
              >
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M5 4v3h5.5v9h2V7H18V4z" />
                </svg>
              </button>
              <button 
                type="button" 
                onClick={() => applyFormat('bold')}
                disabled={!isFormattedMode}
                className={`font-bold ${isFormattedMode ? 'text-gray-600 hover:text-gray-900' : 'text-gray-300 cursor-not-allowed'}`}
                title="Bold"
              >
                B
              </button>
              <button 
                type="button" 
                onClick={() => applyFormat('italic')}
                disabled={!isFormattedMode}
                className={`italic ${isFormattedMode ? 'text-gray-600 hover:text-gray-900' : 'text-gray-300 cursor-not-allowed'}`}
                title="Italic"
              >
                I
              </button>
              <button 
                type="button" 
                onClick={() => applyFormat('underline')}
                disabled={!isFormattedMode}
                className={`underline ${isFormattedMode ? 'text-gray-600 hover:text-gray-900' : 'text-gray-300 cursor-not-allowed'}`}
                title="Underline"
              >
                U
              </button>
            </div>

            {/* Send Later Dropdown */}
            {showSendLater && (
              <div className="absolute right-6 top-20 bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-64 z-10">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Send Later</h3>
                <input
                  type="datetime-local"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 mb-3"
                />
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      tomorrow.setHours(9, 0, 0, 0);
                      setFormData({ ...formData, startTime: tomorrow.toISOString().slice(0, 16) });
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-900 hover:bg-gray-50 rounded"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      tomorrow.setHours(10, 0, 0, 0);
                      setFormData({ ...formData, startTime: tomorrow.toISOString().slice(0, 16) });
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-900 hover:bg-gray-50 rounded"
                  >
                    Tomorrow, 10:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      tomorrow.setHours(11, 0, 0, 0);
                      setFormData({ ...formData, startTime: tomorrow.toISOString().slice(0, 16) });
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-900 hover:bg-gray-50 rounded"
                  >
                    Tomorrow, 11:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      tomorrow.setHours(15, 0, 0, 0);
                      setFormData({ ...formData, startTime: tomorrow.toISOString().slice(0, 16) });
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-gray-900 hover:bg-gray-50 rounded"
                  >
                    Tomorrow, 3:00 PM
                  </button>
                </div>
                <div className="mt-4 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowSendLater(false)}
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSendLater(false)}
                    className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
