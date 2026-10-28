'use client'

import { useEffect, useState } from 'react'
import { MessageSquareText, Send, Star, Trash2 } from 'lucide-react'
import type { StoreProduct } from '@/context/store-context'
import { supabaseClient } from '@/lib/supabase-client'

type Comment = { id: string; text: string; date: string; rating: number; author: string; isMine: boolean }

const RATING_LABELS = ['اختر تقييمك', 'سيء', 'مقبول', 'جيد', 'جيد جداً', 'ممتاز']
const RATING_COLORS = [
  'text-muted-foreground',
  'text-red-600',
  'text-orange-600',
  'text-amber-600',
  'text-lime-600',
  'text-green-600',
]

export function ReviewsSection({ product }: { product: StoreProduct }) {
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [message, setMessage] = useState('')

  const displayRating = hoverRating || rating

  const loadComments = async () => {
    try {
      const { data, error } = await supabaseClient.rpc('get_product_reviews', { p_product_id: String(product.id) })
      if (error) {
        console.error('[reviews] فشل جلب التعليقات:', error)
        return
      }
      const rows = Array.isArray(data) ? data : []
      setComments(
        rows.map((r: any) => ({
          id: String(r.id),
          text: r.comment,
          date: new Date(r.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' }),
          rating: r.rating,
          author: r.author_name || 'عميل wafi',
          isMine: Boolean(r.is_mine),
        }))
      )
    } catch (err) {
      console.error('[reviews] فشل جلب التعليقات:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadComments()
  }, [product.id])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedText = text.trim()
    if (!trimmedText || rating === 0) return

    const { data: sessionData } = await supabaseClient.auth.getSession()
    const userId = sessionData.session?.user?.id
    if (!userId) {
      setMessage('سجّل الدخول لإضافة تعليق')
      window.setTimeout(() => setMessage(''), 2500)
      return
    }

    try {
      const { error } = await supabaseClient.from('product_reviews').insert({
        product_id: String(product.id),
        user_id: userId,
        rating,
        comment: trimmedText,
      })
      if (error) {
        if (error.code === '23505') {
          setMessage('لقد علّقت على هذا المنتج مسبقاً')
        } else {
          console.error('[reviews] فشل إضافة التعليق:', error)
          setMessage('تعذّر إرسال التعليق، حاول مرة أخرى')
        }
        window.setTimeout(() => setMessage(''), 3000)
        return
      }
      setText('')
      setRating(0)
      setMessage('تم إرسال تعليقك ✓')
      window.setTimeout(() => setMessage(''), 1800)
      await loadComments()
    } catch (err) {
      console.error('[reviews] فشل إضافة التعليق:', err)
      setMessage('تعذّر إرسال التعليق، حاول مرة أخرى')
      window.setTimeout(() => setMessage(''), 3000)
    }
  }

  async function deleteComment(id: string) {
    try {
      const { error } = await supabaseClient.from('product_reviews').delete().eq('id', id)
      if (error) {
        console.error('[reviews] فشل حذف التعليق:', error)
        return
      }
      await loadComments()
    } catch (err) {
      console.error('[reviews] فشل حذف التعليق:', err)
    }
  }

  return (
    <section className="mt-12 space-y-6" aria-labelledby="comments-heading">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-l from-primary via-amber-400 to-primary/60" />

        <div className="flex items-center gap-2">
          <MessageSquareText className="size-4 text-primary" aria-hidden />
          <h2 id="comments-heading" className="text-base font-bold">شارك تعليقك</h2>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">شاركنا رأيك لمساعدة الآخرين على الاختيار</p>

        <form onSubmit={submit} className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span id="rating-label" className="text-sm font-semibold">تقييمك</span>
            <div
              role="group"
              aria-labelledby="rating-label"
              className="flex items-center"
              onMouseLeave={() => setHoverRating(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  onMouseEnter={() => setHoverRating(value)}
                  aria-label={`${value} نجوم`}
                  aria-pressed={rating === value}
                  className="rounded-md p-0.5 transition hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Star
                    className={`size-7 transition-colors ${
                      value <= displayRating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className={`text-sm font-semibold transition-colors ${RATING_COLORS[displayRating]}`}>
              {RATING_LABELS[displayRating]}
            </span>
          </div>

          <div>
            <label htmlFor="comment-text" className="sr-only">نص التعليق</label>
            <textarea
              id="comment-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="اكتب تعليقك هنا..."
              rows={3}
              maxLength={1000}
              className="w-full resize-none rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm leading-6 outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {message && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                message.includes('✓')
                  ? 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-400'
                  : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
              }`}
            >
              {message}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              disabled={!text.trim() || rating === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="size-4 rtl:-scale-x-100" />
              إرسال
            </button>
            <div className={`text-xs ${text.length > 900 ? 'text-amber-600' : 'text-muted-foreground'}`}>
              {text.length}/1000
            </div>
          </div>
        </form>
      </div>

      <div>
        <h2 className="mb-6 text-2xl font-bold">آراء العملاء</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">جاري تحميل آراء العملاء...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">كن أول من يقيّم هذا المنتج</p>
        ) : (
          <div className="max-h-[480px] overflow-y-auto overscroll-contain pe-1">
            <div className="grid gap-4 md:grid-cols-2">
              {comments.map((comment) => (
                <div key={comment.id} className="glass rounded-3xl p-5">
                  <div className="flex items-center justify-between">
                    <b>{comment.author}</b>
                    <span className="text-xs text-muted-foreground">{comment.date}</span>
                  </div>
                  <div className="my-3 flex gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Star key={value} className={`size-4 ${value <= comment.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                    ))}
                  </div>
                  <p className="text-sm leading-7 text-muted-foreground">{comment.text}</p>
                  {comment.isMine && (
                    <button type="button" onClick={() => deleteComment(comment.id)} className="mt-3 inline-flex items-center gap-1 text-xs text-red-600 transition hover:text-red-700" aria-label="حذف التعليق">
                      <Trash2 className="size-3.5" /> حذف
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export function ReviewsSummary({ product }: { product: StoreProduct }) { return null }