'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import AppShell from '@/app/components/AppShell'

export default function NewActivityPage() {
  const router = useRouter()
  const [stores, setStores] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    company_id: '',
    action: '',
    outcome: '',
    note: ''
  })

  useEffect(() => {
    // Get stores in agent's territory
    fetch('/api/agent/stores')
      .then(res => res.json())
      .then(data => {
        setStores(data || [])
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
      })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const response = await fetch('/api/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        router.push('/agent/activity')
      } else {
        const data = await response.json()
        alert(data.error || 'Failed to log activity')
      }
    } catch (error) {
      alert('Failed to log activity. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <AppShell>
      <div className="h-full overflow-y-auto w-full">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href="/agent/activity"
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Activity Log
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Log New Activity
            </h3>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="company_id" className="block text-sm font-medium text-gray-300">
                  Store *
                </label>
                <select
                  name="company_id"
                  id="company_id"
                  required
                  value={formData.company_id}
                  onChange={handleChange}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a store</option>
                  {stores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name} ({store.customer_number})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="action" className="block text-sm font-medium text-gray-300">
                  Activity Type *
                </label>
                <select
                  name="action"
                  id="action"
                  required
                  value={formData.action}
                  onChange={handleChange}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select activity type</option>
                  <option value="Check-In">Check-In</option>
                  <option value="Call">Call</option>
                  <option value="Email">Email</option>
                  <option value="SMS">SMS</option>
                  <option value="Note">Note</option>
                  <option value="Visit">Visit</option>
                  <option value="Meeting">Meeting</option>
                </select>
              </div>

              <div>
                <label htmlFor="outcome" className="block text-sm font-medium text-gray-300">
                  Outcome
                </label>
                <select
                  name="outcome"
                  id="outcome"
                  value={formData.outcome}
                  onChange={handleChange}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select outcome (optional)</option>
                  <option value="Spoke to DM">Spoke to DM</option>
                  <option value="Spoke to Staff Member">Spoke to Staff Member</option>
                  <option value="Didn't speak to DM">Didn't speak to DM</option>
                  <option value="Appointment Booked">Appointment Booked</option>
                  <option value="Rescheduled">Rescheduled</option>
                  <option value="Left Message">Left Message</option>
                  <option value="No Answer">No Answer</option>
                  <option value="N/A">N/A</option>
                </select>
              </div>

              <div>
                <label htmlFor="note" className="block text-sm font-medium text-gray-300">
                  Notes
                </label>
                <textarea
                  name="note"
                  id="note"
                  rows={4}
                  value={formData.note}
                  onChange={handleChange}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Details about the interaction..."
                />
              </div>

              <div className="flex justify-end space-x-3">
                <Link
                  href="/agent/activity"
                  className="bg-gray-900 py-2 px-4 border border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-300 hover:bg-gray-800"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-blue-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Logging...' : 'Log Activity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  )
}