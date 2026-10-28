
import { supabaseClient } from '@/lib/supabase-client'

// ==================== الأنواع ====================
export type SignUpData = {
  email: string
  firstName: string
  lastName: string
  phoneNumber: string
  whatsappNumber: string
}

export type AuthResult = {
  success: boolean
  message: string
  user?: {
    id: string
    email: string
    firstName: string
    lastName: string
    phoneNumber: string
    whatsappNumber: string
  }
}

// ==================== إنشاء حساب - الخطوة 1: إرسال OTP عبر Supabase Auth ====================
// الهدف: التحقق من أن الإيميل غير موجود وإرسال كود على البريد عبر Supabase Email OTP
export const signUpStep1 = async (email: string): Promise<AuthResult> => {
  try {
    // 1. التحقق من أن الإيميل لا يوجد بالفعل في جدول users المخصص
    const existingUser = await checkUserExists(email)
    if (existingUser) {
      return {
        success: false,
        message: 'هذا البريد الإلكتروني مسجل بالفعل',
      }
    }

    // 2. طلب إرسال OTP عبر signInWithOtp مع shouldCreateUser=true
    //    (حل خطأ "Signup requires a valid password": نستخدم تدفق OTP وليس signUp بالكلمة السرية)
    const { error } = await supabaseClient.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        data: {
          firstName: '',
          lastName: '',
          phoneNumber: '',
          whatsappNumber: '',
        },
      },
    })

    if (error) {
      console.error('[signUpStep1] Supabase signInWithOtp (signup) error:', error.message)
      return {
        success: false,
        message: error.message || 'فشل إرسال رمز التحقق',
      }
    }

    return {
      success: true,
      message: 'تم إرسال رمز التحقق على بريدك الإلكتروني',
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
    console.error('[signUpStep1] 🔴 Error:', msg)
    return { success: false, message: msg }
  }
}

// ==================== إنشاء حساب - الخطوة 2: التحقق وحفظ البيانات ====================
// الهدف: التحقق من كود OTP عبر Supabase + حفظ بيانات المستخدم الجديد في جدول users + meta_data
export const signUpStep2 = async (
  email: string,
  otp: string,
  userData: SignUpData
): Promise<AuthResult> => {
  try {
    // 1. التحقق من الكود عبر Supabase Auth verifyOtp
    //    ⚠️ بما أننا استخدمنا signInWithOtp لإرسال الكود → نوع التحقق هو 'email' وليس 'signup'
    let verifyResult = await supabaseClient.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: 'email',
    })

    let { data, error } = verifyResult

    if (error) {
      // تجربة بديلة: type='signup' فقط في حال كانت إعدادات قديمة تستخدم هذا النوع
      console.warn('[signUpStep2] تجربة type=signup بعد فشل type=email:', error.message)
      verifyResult = await supabaseClient.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: 'signup',
      })
      if (verifyResult.error) {
        console.error('[signUpStep2] Supabase verifyOtp error:', verifyResult.error.message)
        return {
          success: false,
          message: verifyResult.error.message || 'الرمز غير صحيح',
        }
      }
      data = verifyResult.data
      error = null
    }

    const authUserId = data?.user?.id
    if (!authUserId) {
      return {
        success: false,
        message: 'فشل التحقق من الرمز (لم يتم استرجاع معرف المستخدم)',
      }
    }

    // 2. مزامنة بيانات الملف الشخصي إلى auth.users.raw_user_meta_data
    try {
      await supabaseClient.auth.updateUser({
        data: {
          firstName: userData.firstName,
          lastName: userData.lastName,
          phoneNumber: userData.phoneNumber,
          whatsappNumber: userData.whatsappNumber,
        },
      })
    } catch (metaErr) {
      console.warn('[signUpStep2] ⚠️ فشل مزامنة meta_data — نكمل بدونها:', metaErr instanceof Error ? metaErr.message : metaErr)
    }

    // 3. حفظ المستخدم الجديد في جدول users المخصص مع الربط بـ auth_user_id
    const insertResult = await insertUser(userData, authUserId)
    if (!insertResult.success) {
      return {
        success: false,
        message: insertResult.message,
      }
    }

    console.log(`[signUpStep2] ✅ تم إنشاء حساب جديد: ${email} (authUserId=${authUserId})`)
    return {
      success: true,
      message: 'تم إنشاء حسابك بنجاح',
      user: insertResult.user,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
    console.error('[signUpStep2] 🔴 Error:', msg)
    return { success: false, message: msg }
  }
}

// ==================== تسجيل الدخول - الخطوة 1: إرسال OTP عبر Supabase Auth ====================
// الهدف: التحقق من أن الإيميل موجود وإرسال كود على البريد
export const signInStep1 = async (email: string): Promise<AuthResult> => {
  try {
    // 1. التحقق من أن الإيميل موجود في جدول users المخصص
    const existingUser = await checkUserExists(email)
    if (!existingUser) {
      return {
        success: false,
        message: 'هذا البريد الإلكتروني غير مسجل',
      }
    }

    // 2. طلب إرسال OTP عبر Supabase (بدون إنشاء مستخدم جديد: shouldCreateUser=false)
    const { error } = await supabaseClient.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: false,
      },
    })

    if (error) {
      console.error('[signInStep1] Supabase signInWithOtp error:', error.message)
      return {
        success: false,
        message: error.message || 'فشل إرسال رمز التحقق',
      }
    }

    return {
      success: true,
      message: 'تم إرسال رمز التحقق على بريدك الإلكتروني',
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
    console.error('[signInStep1] 🔴 Error:', msg)
    return { success: false, message: msg }
  }
}

// ==================== تسجيل الدخول - الخطوة 2: التحقق واسترجاع البيانات ====================
// الهدف: التحقق من كود OTP عبر Supabase + جلب بيانات المستخدم من جدول users
export const signInStep2 = async (
  email: string,
  otp: string
): Promise<AuthResult> => {
  try {
    // 1. التحقق من الكود عبر Supabase verifyOtp مع type='email' (تسجيل الدخول)
    const { data, error } = await supabaseClient.auth.verifyOtp({
      email: email.trim(),
      token: otp.trim(),
      type: 'email',
    })

    if (error) {
      console.error('[signInStep2] Supabase verifyOtp error:', error.message)
      return {
        success: false,
        message: error.message || 'الرمز غير صحيح',
      }
    }

    if (!data?.user?.id) {
      return {
        success: false,
        message: 'فشل التحقق من الرمز',
      }
    }

    // 2. جلب بيانات المستخدم من جدول users المخصص
    const user = await getCurrentProfile()
    if (!user) {
      return {
        success: false,
        message: 'فشل تحميل بيانات المستخدم', 
      }
    }

    console.log(`[signInStep2] ✅ تم تسجيل الدخول: ${email} (authUserId=${data.user.id})`)
    return {
      success: true,
      message: 'تم تسجيل الدخول بنجاح',
      user,
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
    console.error('[signInStep2] 🔴 Error:', msg)
    return { success: false, message: msg }
  }
}

// ==================== دوال مساعدة (Private Functions) ====================

// 1. التحقق من وجود المستخدم بالبريد الإلكتروني
const checkUserExists = async (email: string): Promise<boolean> => {
  try {
    const { data, error } = await supabaseClient.rpc('user_exists_by_email', { p_email: email.trim() })
    if (error) {
      console.error('[checkUserExists]', error)
      return false
    }
    return data === true
  } catch (error) {
    console.error('[checkUserExists]', error)
    return false
  }
}

// 2. حفظ مستخدم جديد في جدول users وربطه بمستخدم Supabase Auth
const insertUser = async (
  userData: SignUpData,
  authUserId: string
): Promise<{ success: boolean; message: string; user?: any }> => {
  try {
    const { error } = await supabaseClient.from('users').insert({
      email: userData.email,
      first_name: userData.firstName,
      last_name: userData.lastName,
      phone_number: userData.phoneNumber,
      whatsapp_number: userData.whatsappNumber,
      auth_user_id: authUserId,
    })
    if (error) {
      console.error('[insertUser]', error)
      return { success: false, message: 'فشل حفظ بيانات المستخدم' }
    }

    return {
      success: true,
      message: 'تم حفظ بيانات المستخدم',
      user: {
        id: authUserId,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phoneNumber: userData.phoneNumber,
        whatsappNumber: userData.whatsappNumber,
      },
    }
  } catch (err) {
    console.error('[insertUser]', err)
    return { success: false, message: 'فشل حفظ بيانات المستخدم' }
  }
}

// 3. جلب ملف المستخدم المرتبط بالجلسة الحالية
const getCurrentProfile = async (): Promise<AuthResult['user'] | null> => {
  try {
    const { data: { user } } = await supabaseClient.auth.getUser()
    if (!user) return null

    const { data, error } = await supabaseClient
      .from('users')
      .select('*')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (error) {
      console.error('[getCurrentProfile]', error)
      return null
    }
    if (!data) return null

    return {
      id: data.id,
      email: data.email,
      firstName: data.first_name,
      lastName: data.last_name,
      phoneNumber: data.phone_number,
      whatsappNumber: data.whatsapp_number,
    }
  } catch (err) {
    console.error('[getCurrentProfile]', err)
    return null
  }
}
