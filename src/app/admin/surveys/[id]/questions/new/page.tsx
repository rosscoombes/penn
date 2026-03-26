import { createServerSupabaseClient } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function NewQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile || !['super_admin', 'brand_admin'].includes(profile.role)) {
    redirect('/')
  }

  // Get survey
  const { data: survey } = await supabase
    .from('surveys')
    .select('id, name, brand_org_id')
    .eq('id', id)
    .single()

  if (!survey) {
    redirect('/admin/surveys')
  }

  // Check access
  if (profile.role === 'brand_admin' && survey.brand_org_id !== profile.brand_org_id) {
    redirect('/admin/surveys')
  }

  // Get planograms for this brand org (for planogram questions)
  const { data: planograms } = await supabase
    .from('planograms')
    .select('id, name')
    .eq('brand_org_id', survey.brand_org_id)
    .order('name')

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link
            href={`/admin/surveys/${id}`}
            className="text-blue-400 hover:text-blue-300"
          >
            ← Back to Survey
          </Link>
        </div>

        <div className="bg-gray-900 shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-white mb-4">
              Add Question to {survey.name}
            </h3>

            <form action={`/api/surveys/${id}/questions`} method="POST" className="space-y-6">
              <div>
                <label htmlFor="question" className="block text-sm font-medium text-gray-300">
                  Question Text *
                </label>
                <input
                  type="text"
                  name="question"
                  id="question"
                  required
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g. Is the store open and operational?"
                />
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-300">
                  Description
                </label>
                <input
                  type="text"
                  name="description"
                  id="description"
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Optional help text for the question"
                />
              </div>

              <div>
                <label htmlFor="style" className="block text-sm font-medium text-gray-300">
                  Question Type *
                </label>
                <select
                  name="style"
                  id="style"
                  required
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select question type</option>
                  <option value="radio">Radio - Yes/No or binary choice</option>
                  <option value="single">Single Select - Choose one from list</option>
                  <option value="multi">Multi Select - Choose multiple from list</option>
                  <option value="text">Text - Free text answer</option>
                  <option value="number">Number - Numeric input</option>
                  <option value="date">Date - Date picker</option>
                  <option value="file">File - Photo/file upload</option>
                  <option value="planogram">Planogram - Interactive product grid</option>
                </select>
              </div>

              <div id="options-container" className="hidden">
                <label htmlFor="options" className="block text-sm font-medium text-gray-300">
                  Options (one per line)
                </label>
                <textarea
                  name="options"
                  id="options"
                  rows={4}
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Option 1&#10;Option 2&#10;Option 3"
                />
              </div>

              <div id="planogram-container" className="hidden">
                <label htmlFor="planogram_id" className="block text-sm font-medium text-gray-300">
                  Planogram *
                </label>
                <select
                  name="planogram_id"
                  id="planogram_id"
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a planogram</option>
                  {planograms?.map((planogram) => (
                    <option key={planogram.id} value={planogram.id}>
                      {planogram.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="section" className="block text-sm font-medium text-gray-300">
                  Section
                </label>
                <input
                  type="text"
                  name="section"
                  id="section"
                  className="mt-1 block w-full border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g. Store Status, Staffing, Planogram Compliance"
                />
              </div>

              <div className="flex justify-end space-x-3">
                <Link
                  href={`/admin/surveys/${id}`}
                  className="bg-gray-900 py-2 px-4 border border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-300 hover:bg-gray-800"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  className="bg-blue-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-blue-700"
                >
                  Add Question
                </button>
              </div>
            </form>
          </div>
        </div>

        <script dangerouslySetInnerHTML={{
          __html: `
            document.getElementById('style').addEventListener('change', function(e) {
              const style = e.target.value;
              const optionsContainer = document.getElementById('options-container');
              const planogramContainer = document.getElementById('planogram-container');
              const optionsTextarea = document.getElementById('options');

              if (['radio', 'single', 'multi'].includes(style)) {
                optionsContainer.classList.remove('hidden');
                planogramContainer.classList.add('hidden');
                optionsTextarea.required = true;
              } else if (style === 'planogram') {
                optionsContainer.classList.add('hidden');
                planogramContainer.classList.remove('hidden');
                optionsTextarea.required = false;
                document.getElementById('planogram_id').required = true;
              } else {
                optionsContainer.classList.add('hidden');
                planogramContainer.classList.add('hidden');
                optionsTextarea.required = false;
                document.getElementById('planogram_id').required = false;
              }
            });
          `
        }} />
      </div>
    </div>
  )
}