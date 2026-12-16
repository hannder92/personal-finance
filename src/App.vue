<script setup lang="ts">
import { watchEffect } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import DesktopNav from '@/components/common/DesktopNav.vue'
import DemoBanner from '@/components/demo/DemoBanner.vue'
import LanguageToggle from '@/components/common/LanguageToggle.vue'
import MobileBottomNav from '@/components/common/MobileBottomNav.vue'
import StorageErrorToast from '@/components/common/StorageErrorToast.vue'
import ThemeToggle from '@/components/common/ThemeToggle.vue'
import { useLocale } from '@/composables/useLocale'
import { useTheme } from '@/composables/useTheme'

const { t } = useI18n()
const { theme, setTheme } = useTheme()
const { locale, setLocale } = useLocale()
const { te } = useI18n()
const route = useRoute()

// Per-route tab titles so history, bookmarks and shared links say where they point.
watchEffect(() => {
  const app = t('nav.appName')
  const key = `meta.${String(route.name ?? '')}`
  document.title = route.name && route.name !== 'dashboard' && te(key) ? `${t(key)} · ${app}` : app
})
</script>

<template>
  <div class="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-50">
    <header
      class="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95"
    >
      <div class="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
        <RouterLink
          to="/"
          class="shrink-0 text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          {{ t('nav.appName') }}
        </RouterLink>

        <DesktopNav />

        <div class="ml-auto flex shrink-0 items-center gap-2">
          <ThemeToggle
            :model-value="theme"
            @update:model-value="setTheme"
          />
          <LanguageToggle
            :model-value="locale"
            @update:model-value="setLocale"
          />
        </div>
      </div>
      <DemoBanner />
    </header>

    <main class="overflow-x-hidden pb-16 md:pb-0">
      <RouterView v-slot="{ Component }">
        <Transition
          name="fade"
          mode="out-in"
        >
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>

    <MobileBottomNav />
    <StorageErrorToast />
  </div>
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 160ms ease,
    transform 160ms ease;
}
.fade-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .fade-enter-active,
  .fade-leave-active {
    transition: none;
  }
  .fade-enter-from {
    transform: none;
  }
}
</style>
