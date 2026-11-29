// We import the CSS which is extracted to its own file by esbuild.
// Remove this line if you add a your own CSS build pipeline (e.g postcss).

// If you want to use Phoenix channels, run `mix help phx.gen.channel`
// to get started and then uncomment the line below.
// import "./user_socket.js"

// You can include dependencies in two ways.
//
// The simplest option is to put them in assets/vendor and
// import them using relative paths:
//
//     import "../vendor/some-package.js"
//
// Alternatively, you can `npm install some-package --prefix assets` and import
// them using a path starting with the package name:
//
//     import "some-package"
//

// Include phoenix_html to handle method=PUT/DELETE in forms and buttons.
import "phoenix_html"
// Establish Phoenix Socket and LiveView configuration.
import { Socket } from "phoenix"
import { LiveSocket } from "phoenix_live_view"
import topbar from "../vendor/topbar"
import { Observatory } from "./observatory"
import { Oikoumene } from "./oikoumene/index.js"

let Hooks = {}

Hooks.Observatory = Observatory
Hooks.Oikoumene = Oikoumene

Hooks.SceneFocusManager = {
    mounted() {
        this.handleEvent("focus_post_input", () => {
            // Use requestAnimationFrame to ensure DOM has updated
            requestAnimationFrame(() => {
                const input = document.getElementById("post-content-input");
                if (input) {
                    input.focus();
                }
            });
        });

        // Ctrl+Up/Down to cycle between scenes
        this._handleSceneKeys = (e) => {
            if (e.ctrlKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                e.preventDefault();
                this.pushEvent("cycle_scene", {
                    direction: e.key === "ArrowUp" ? "up" : "down"
                });
            }
        };
        window.addEventListener("keydown", this._handleSceneKeys);

        // Page Visibility API — notify server when tab is hidden/shown
        this._handleVisibility = () => {
            this.pushEvent("tab_visibility_changed", { visible: !document.hidden });
        };
        document.addEventListener("visibilitychange", this._handleVisibility);
        // Push initial state so tabs opened in the background start correctly
        this.pushEvent("tab_visibility_changed", { visible: !document.hidden });
    },

    destroyed() {
        if (this._handleSceneKeys) {
            window.removeEventListener("keydown", this._handleSceneKeys);
        }
        if (this._handleVisibility) {
            document.removeEventListener("visibilitychange", this._handleVisibility);
        }
    }
}

Hooks.ChatScrollManager = {
    mounted() {
        this._currentSceneId = this.el.dataset.sceneId || null;
        this._wasNearBottom = true;
        this._loadingMore = false;
        this._scrollHeightBeforeUpdate = 0;
        this._scrollTopBeforeUpdate = 0;
        this._lastReportedPostId = null;
        this._readTrackTimer = null;

        // Scroll to bottom on mount
        this.scrollToBottom();

        // Read tracking via scroll
        this._trackReadPosts = () => {
            if (this.el.dataset.smartUnread !== 'true') return;
            const posts = this.el.querySelectorAll('[data-post-id]');
            // Use getBoundingClientRect for sub-pixel-accurate coordinates.
            // The old approach (offsetTop + offsetHeight <= scrollTop + clientHeight)
            // mixed integer layout values with a potentially-fractional scrollTop,
            // causing the bottommost post to fail the check by a fraction of a pixel
            // and its post_id to be excluded from maxId — leading to mark_posts_read
            // being sent with an older post_id and the read mark regressing.
            // A post counts as seen if its top has entered the container's visible
            // area (includes posts already scrolled fully past).
            const containerBottom = this.el.getBoundingClientRect().bottom;
            let maxId = null;
            for (const post of posts) {
                if (post.getBoundingClientRect().top < containerBottom) {
                    const id = parseInt(post.dataset.postId, 10);
                    if (!maxId || id > maxId) maxId = id;
                }
            }
            if (maxId && maxId > (this._lastReportedPostId || 0)) {
                this._lastReportedPostId = maxId;
                this.pushEvent('mark_posts_read', { post_id: maxId });
            }
        };

        this.el.addEventListener('scroll', () => {
            clearTimeout(this._readTrackTimer);
            this._readTrackTimer = setTimeout(this._trackReadPosts, 600);
        });

        // Sentinel for infinite scroll — rendered by the template, not injected here
        this._sentinel = this.el.querySelector('#load-more-sentinel');

        this._observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting &&
                this.el.dataset.hasMore === 'true' &&
                !this._loadingMore) {
                this._loadingMore = true;
                this.pushEvent('load_more_posts', {});
            }
        }, { root: this.el, threshold: 0 });

        this._observer.observe(this._sentinel);

        // Listen for new posts from server
        this.handleEvent("new_post_received", ({ is_own_post }) => {
            if (is_own_post) {
                // Always scroll for own posts
                this.scrollToBottom();
            } else {
                // Only scroll if user was near bottom before the DOM patch
                if (this._wasNearBottom) {
                    this.scrollToBottom();
                }
            }
        });

        this.handleEvent("scroll_to_bottom", () => {
            if (this.isNearBottom()) {
                this.scrollToBottom();
            }
        })

        this.handleEvent("scroll_to_bottom_bugfix", () => {
            this.scrollToBottom();
        })

        // Handle "Load More" - preserve scroll position using scrollHeight delta
        this.handleEvent("posts_loaded", () => {
            this._loadingMore = false;
            const delta = this.el.scrollHeight - this._scrollHeightBeforeUpdate;
            if (delta > 0) {
                this.el.scrollTop = this._scrollTopBeforeUpdate + delta;
            }
        });
    },

    beforeUpdate() {
        this._wasNearBottom = this.isNearBottom();
        this._scrollHeightBeforeUpdate = this.el.scrollHeight;
        this._scrollTopBeforeUpdate = this.el.scrollTop;
    },

    updated() {
        // Only scroll on scene change, not on every DOM patch (e.g. new posts)
        const newSceneId = this.el.dataset.sceneId || null;
        if (newSceneId !== this._currentSceneId) {
            // Cancel any pending read-tracker from the previous scene so it doesn't
            // fire against the new scene's DOM and advance the wrong read mark.
            clearTimeout(this._readTrackTimer);
            this._readTrackTimer = null;
            this._currentSceneId = newSceneId;
            this._loadingMore = false;
            this._lastReportedPostId = null;

            const smartUnread = this.el.dataset.smartUnread === 'true';
            const divider = this.el.querySelector('#unread-divider');

            if (smartUnread && divider) {
                requestAnimationFrame(() => {
                    divider.scrollIntoView({ block: 'start' });
                });
            } else {
                this.scrollToBottom();
            }

            // Force a fresh IntersectionObserver evaluation after scene change.
            // The observer only fires on state *transitions*; if the sentinel was already
            // visible in the previous scene (no overflow), switching to a new scene with
            // has_more=true won't trigger a callback because the intersection state never
            // changed. Unobserve + re-observe resets the baseline and fires a new callback.
            if (this._observer && this._sentinel) {
                this._observer.unobserve(this._sentinel);
                this._observer.observe(this._sentinel);
            }
        }
    },

    destroyed() {
        if (this._observer) this._observer.disconnect();
        clearTimeout(this._readTrackTimer);
    },

    scrollToBottom() {
        requestAnimationFrame(() => {
            this.el.scrollTop = this.el.scrollHeight;
        });
    },

    isNearBottom() {
        const threshold = 200; // pixels from bottom
        return (this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight) < threshold;
    }
}

Hooks.PostContentInput = {
    mounted() {
        this.currentSceneId = null;
        this.typingTimer = null;
        this.isTyping = false;
        this.initForScene();

        // Save on input + push typing state
        this.el.addEventListener("input", () => {
            const storageKey = `draft_post_${this.currentSceneId}`;
            const hasContent = this.el.value.trim() !== "";

            if (hasContent) {
                localStorage.setItem(storageKey, this.el.value);
            } else {
                localStorage.removeItem(storageKey);
            }

            // Push typing:true only if we weren't already typing (avoid spamming)
            if (!this.isTyping) {
                this.isTyping = true;
                this.pushEvent("typing_state", { typing: true, has_buffer: hasContent });
            }

            // Reset the inactivity timer — after 3s of no input, mark typing as stopped
            clearTimeout(this.typingTimer);
            this.typingTimer = setTimeout(() => {
                this.isTyping = false;
                this.pushEvent("typing_state", {
                    typing: false,
                    has_buffer: this.el.value.trim() !== ""
                });
            }, 3000);
        });

        // Clear on successful form submit
        this.handleEvent("post_submitted", () => {
            const storageKey = `draft_post_${this.currentSceneId}`;
            localStorage.removeItem(storageKey);
            clearTimeout(this.typingTimer);
            this.isTyping = false;
            this.pushEvent("typing_state", { typing: false, has_buffer: false });
        });

        // Focus on mount (combining FocusOnMount behavior)
        this.el.focus();

        // Handle Ctrl+Enter to submit
        this.el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && e.ctrlKey) {
                e.preventDefault();
                // Find the form and submit it
                const form = this.el.closest("form");
                if (form) {
                    // Trigger form submission
                    const submitEvent = new Event("submit", { bubbles: true, cancelable: true });
                    form.dispatchEvent(submitEvent);
                }
            }

            if (e.key === " " && e.ctrlKey) {
                e.preventDefault();
                this.pushEvent("toggle_narrative_mode", {});
            }

            if (e.key === "g" && e.ctrlKey) {
                e.preventDefault();
                document.dispatchEvent(new Event("grimoire:toggle"));
            }
        });
    },

    updated() {
        const newSceneId = this.el.dataset.sceneId;
        if (newSceneId !== this.currentSceneId) {
            this.initForScene();
        }
    },

    initForScene() {
        const newSceneId = this.el.dataset.sceneId;
        this.currentSceneId = newSceneId;
        this.isTyping = false;
        clearTimeout(this.typingTimer);
        const storageKey = `draft_post_${newSceneId}`;

        // Restore saved content for this scene, or clear the textarea
        const saved = localStorage.getItem(storageKey);
        if (saved) {
            this.el.value = saved;
            // Notify server of restored content
            this.pushEvent("update_post_content", { content: saved });
            this.pushEvent("typing_state", { typing: false, has_buffer: true });
        } else {
            this.el.value = "";
            this.pushEvent("typing_state", { typing: false, has_buffer: false });
        }
    },

    destroyed() {
        clearTimeout(this.typingTimer);
    }
}

Hooks.Grimoire = {
    mounted() {
        this.textareaId = this.el.dataset.textareaId;
        this.trigger = this.el.querySelector(".grimoire-trigger");
        this.popover = this.el.querySelector(".grimoire-popover");
        this.glyphsContainer = this.el.querySelector(".grimoire-glyphs");
        this.addInput = this.el.querySelector(".grimoire-add-input");
        this.addBtn = this.el.querySelector(".grimoire-add-btn");
        this.selectedIndex = 0;

        this.loadGlyphs();
        this.renderGlyphs();

        // Toggle popover on trigger click
        this.trigger.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.togglePopover();
        });

        // + button reveals the add input
        this.addBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.showAddInput();
        });

        // Add input: Enter saves, Escape cancels
        this.addInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                this.addGlyph();
            } else if (e.key === "Escape") {
                e.preventDefault();
                this.hideAddInput();
            }
        });

        // Arrow key + Escape navigation on the popover
        this.popover.addEventListener("keydown", (e) => {
            if (this.addInput.style.display !== "none") return; // input is open, don't nav
            const items = this.getNavItems();
            if (!items.length) return;

            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % items.length;
                this.focusSelected(items);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + items.length) % items.length;
                this.focusSelected(items);
            } else if (e.key === "Enter") {
                e.preventDefault();
                items[this.selectedIndex]?.click();
            } else if (e.key === "Escape") {
                e.preventDefault();
                this.closePopover();
            }
        });

        // Close popover on outside click
        this._outsideClick = (e) => {
            if (this.popover.style.display !== "none" && !this.el.contains(e.target)) {
                this.popover.style.display = "none";
            }
        };
        document.addEventListener("click", this._outsideClick);

        // Listen for grimoire:toggle from Ctrl+G
        this._toggleHandler = () => this.togglePopover();
        document.addEventListener("grimoire:toggle", this._toggleHandler);
    },

    destroyed() {
        document.removeEventListener("click", this._outsideClick);
        document.removeEventListener("grimoire:toggle", this._toggleHandler);
    },

    getNavItems() {
        // All glyph buttons + the add button, in DOM order
        const btns = Array.from(this.glyphsContainer.querySelectorAll(".grimoire-glyph-btn"));
        btns.push(this.addBtn);
        return btns;
    },

    focusSelected(items) {
        items = items || this.getNavItems();
        if (items[this.selectedIndex]) {
            items[this.selectedIndex].focus();
        }
    },

    loadGlyphs() {
        try {
            this.glyphs = JSON.parse(localStorage.getItem("grimoire_glyphs") || "[]");
        } catch { this.glyphs = []; }
    },

    saveGlyphs() {
        localStorage.setItem("grimoire_glyphs", JSON.stringify(this.glyphs));
    },

    togglePopover() {
        if (this.popover.style.display === "none") {
            this.loadGlyphs();
            this.renderGlyphs();
            this.hideAddInput();
            this.popover.style.display = "block";
            // Select first glyph if any exist, otherwise the + button
            this.selectedIndex = 0;
            this.focusSelected();
        } else {
            this.closePopover();
        }
    },

    closePopover() {
        this.popover.style.display = "none";
        this.hideAddInput();
        const textarea = document.getElementById(this.textareaId);
        if (textarea) textarea.focus();
    },

    showAddInput() {
        this.addInput.style.display = "block";
        this.addInput.value = "";
        this.addInput.focus();
    },

    hideAddInput() {
        this.addInput.style.display = "none";
        this.addInput.value = "";
    },

    renderGlyphs() {
        this.glyphsContainer.innerHTML = "";
        this.glyphs.forEach((g, i) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "grimoire-glyph-btn";
            btn.textContent = g.glyph;
            btn.tabIndex = -1; // managed by arrow keys

            btn.addEventListener("click", (e) => {
                e.preventDefault();
                this.insertGlyph(g.glyph);
            });

            // Right-click to remove
            btn.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                this.glyphs.splice(i, 1);
                this.saveGlyphs();
                this.renderGlyphs();
                this.selectedIndex = Math.min(this.selectedIndex, this.getNavItems().length - 1);
                this.focusSelected();
            });

            // Remove button
            const removeBtn = document.createElement("span");
            removeBtn.className = "grimoire-glyph-remove";
            removeBtn.textContent = "\u00d7";
            removeBtn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.glyphs.splice(i, 1);
                this.saveGlyphs();
                this.renderGlyphs();
                this.selectedIndex = Math.min(this.selectedIndex, this.getNavItems().length - 1);
                this.focusSelected();
            });

            const wrapper = document.createElement("div");
            wrapper.className = "grimoire-glyph-wrapper";
            wrapper.appendChild(btn);
            wrapper.appendChild(removeBtn);
            this.glyphsContainer.appendChild(wrapper);
        });
    },

    addGlyph() {
        const glyph = this.addInput.value.trim();
        if (!glyph) return;
        this.glyphs.push({ glyph });
        this.saveGlyphs();
        this.renderGlyphs();
        this.hideAddInput();
        // Select the newly added glyph (last one before the + button)
        this.selectedIndex = this.glyphs.length - 1;
        this.focusSelected();
    },

    insertGlyph(glyph) {
        const textarea = document.getElementById(this.textareaId);
        if (!textarea) return;

        textarea.focus();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = textarea.value;

        if (start !== end) {
            // Wrap selection
            const selected = text.substring(start, end);
            const newText = text.substring(0, start) + glyph + selected + glyph + text.substring(end);
            textarea.value = newText;
            textarea.selectionStart = start;
            textarea.selectionEnd = end + glyph.length * 2;
        } else {
            // Insert pair, cursor between
            const newText = text.substring(0, start) + glyph + glyph + text.substring(start);
            textarea.value = newText;
            textarea.selectionStart = textarea.selectionEnd = start + glyph.length;
        }

        // Trigger input event so draft-save fires
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        this.popover.style.display = "none";
        this.hideAddInput();
        textarea.focus();
    }
}

Hooks.LibraryBodyEditor = {
    mounted() {
        const slug = this.el.dataset.folioSlug;
        this.storageKey = slug ? `library_body_${slug}` : null;
        this.textarea = document.getElementById("library-body-textarea");

        if (this.storageKey && this.textarea) {
            // Capture server's current folio body BEFORE any restoration
            this.baseValue = this.textarea.value;

            const raw = localStorage.getItem(this.storageKey);
            if (raw) {
                try {
                    const draft = JSON.parse(raw);
                    if (draft.base === this.baseValue) {
                        // Safe: folio body hasn't changed since draft was saved
                        this.textarea.value = draft.content;
                        this.textarea.dispatchEvent(new Event("input", { bubbles: true }));
                    } else {
                        // Stale: underlying folio changed, discard silently
                        localStorage.removeItem(this.storageKey);
                    }
                } catch (_e) {
                    // Malformed entry (e.g. old plain-string format) — discard
                    localStorage.removeItem(this.storageKey);
                }
            }

            this._inputHandler = () => {
                if (this.textarea.value.trim()) {
                    localStorage.setItem(this.storageKey, JSON.stringify({
                        content: this.textarea.value,
                        base: this.baseValue
                    }));
                } else {
                    localStorage.removeItem(this.storageKey);
                }
            };
            this.textarea.addEventListener("input", this._inputHandler);
        }

        this.handleEvent("body_saved", () => {
            if (this.storageKey) localStorage.removeItem(this.storageKey);
        });

        const cancelBtn = this.el.querySelector("[phx-click='cancel_edit_body']");
        if (cancelBtn) {
            cancelBtn.addEventListener("click", () => {
                if (this.storageKey) localStorage.removeItem(this.storageKey);
            });
        }

        this.el.querySelectorAll("[data-insert-tag]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const tagName = btn.dataset.insertTag;
                const textarea = document.getElementById("library-body-textarea");
                if (!textarea) return;

                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                const selected = textarea.value.substring(start, end);
                const insert = `[${tagName}]${selected}[/${tagName}]`;

                textarea.value =
                    textarea.value.substring(0, start) +
                    insert +
                    textarea.value.substring(end);

                const newPos = start + insert.length - `[/${tagName}]`.length;
                textarea.setSelectionRange(newPos, newPos);
                textarea.focus();

                textarea.dispatchEvent(new Event("input", { bubbles: true }));
            });
        });
    },

    destroyed() {
        if (this.textarea && this._inputHandler) {
            this.textarea.removeEventListener("input", this._inputHandler);
        }
    },
}

Hooks.OOCContentInput = {
    mounted() {
        this.currentSceneId = null;
        this.initForScene();

        // Save on input - uses dynamic sceneId lookup
        this.el.addEventListener("input", () => {
            const storageKey = `draft_ooc_${this.currentSceneId}`;
            if (this.el.value.trim()) {
                localStorage.setItem(storageKey, this.el.value);
            } else {
                localStorage.removeItem(storageKey);
            }
        });

        // Clear on successful form submit
        this.handleEvent("post_submitted", () => {
            const storageKey = `draft_ooc_${this.currentSceneId}`;
            localStorage.removeItem(storageKey);
        });

        // Handle Ctrl+Enter to submit
        this.el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && e.ctrlKey) {
                e.preventDefault();
                // Find the form and submit it
                const form = this.el.closest("form");
                if (form) {
                    // Trigger form submission
                    const submitEvent = new Event("submit", { bubbles: true, cancelable: true });
                    form.dispatchEvent(submitEvent);
                }
            }

            if (e.key === " " && e.ctrlKey) {
                e.preventDefault();
                this.pushEvent("toggle_narrative_mode", {});
            }
        });
    },

    updated() {
        const newSceneId = this.el.dataset.sceneId;
        if (newSceneId !== this.currentSceneId) {
            this.initForScene();
        }
    },

    initForScene() {
        const newSceneId = this.el.dataset.sceneId;
        this.currentSceneId = newSceneId;
        const storageKey = `draft_ooc_${newSceneId}`;

        // Restore saved content for this scene, or clear the textarea
        const saved = localStorage.getItem(storageKey);
        if (saved) {
            this.el.value = saved;
            // Notify server of restored content
            this.pushEvent("update_post_content", { ooc_content: saved });
        } else {
            this.el.value = "";
        }
    }
}

Hooks.BBSBoardSort = {
    mounted() { this.setupSortable(); },
    updated() { this.setupSortable(); },
    setupSortable() {
        const managing = this.el.dataset.manage === "true";
        if (managing && !this.sortable) {
            this.sortable = new Sortable(this.el, {
                animation: 150,
                handle: "[data-drag-handle]",
                ghostClass: "opacity-50",
                onEnd: () => {
                    const ids = Array.from(this.el.querySelectorAll("[data-id]")).map(el => el.dataset.id);
                    this.pushEvent("reorder_boards", { ids });
                }
            });
        } else if (!managing && this.sortable) {
            this.sortable.destroy();
            this.sortable = null;
        }
    },
    destroyed() {
        if (this.sortable) this.sortable.destroy();
    }
}

Hooks.Sortable = {
    mounted() {
        new Sortable(this.el, {
            animation: 150,
            ghostClass: "opacity-50",
            onEnd: (event) => {
                this.pushEvent("reorder_song", {
                    new_order: event.newIndex,
                    song_id: event.item.dataset.id
                });
            }
        });
    }
}

Hooks.ContentDragDrop = {
    mounted() {
        this.setupDragDrop();
    },
    updated() {
        this.setupDragDrop();
    },
    setupDragDrop() {
        const hook = this;
        const container = this.el;

        // Make draggable items work
        container.querySelectorAll("[data-draggable]").forEach(item => {
            item.setAttribute("draggable", "true");

            item.ondragstart = (e) => {
                e.dataTransfer.setData("text/plain", JSON.stringify({
                    id: item.dataset.id,
                    type: item.dataset.type
                }));
                e.dataTransfer.effectAllowed = "move";
                item.classList.add("opacity-50");
            };

            item.ondragend = () => {
                item.classList.remove("opacity-50");
                // Clean up any lingering drop highlights
                container.querySelectorAll(".drop-highlight").forEach(el => {
                    el.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
                });
            };
        });

        // Make folder cards into drop targets
        container.querySelectorAll("[data-drop-folder]").forEach(folder => {
            folder.ondragover = (e) => {
                // Don't allow dropping a folder on itself
                const raw = e.dataTransfer.types.includes("text/plain");
                if (!raw) return;

                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                folder.classList.add("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
            };

            folder.ondragleave = (e) => {
                // Only remove highlight if we actually left this element
                if (!folder.contains(e.relatedTarget)) {
                    folder.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
                }
            };

            folder.ondrop = (e) => {
                e.preventDefault();
                folder.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");

                let data;
                try {
                    data = JSON.parse(e.dataTransfer.getData("text/plain"));
                } catch { return; }

                const targetFolderId = folder.dataset.dropFolder;

                // Don't drop a folder into itself
                if (data.type === "folder" && data.id === targetFolderId) return;

                hook.pushEvent("drop_into_folder", {
                    item_id: data.id,
                    item_type: data.type,
                    folder_id: targetFolderId
                });
            };
        });

        // Parent folder drop zone
        const parentZone = container.querySelector("[data-drop-parent]");
        if (parentZone) {
            parentZone.ondragover = (e) => {
                if (!e.dataTransfer.types.includes("text/plain")) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                parentZone.classList.add("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
            };

            parentZone.ondragleave = (e) => {
                if (!parentZone.contains(e.relatedTarget)) {
                    parentZone.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");
                }
            };

            parentZone.ondrop = (e) => {
                e.preventDefault();
                parentZone.classList.remove("drop-highlight", "ring-2", "ring-purple-400", "bg-purple-900/20");

                let data;
                try {
                    data = JSON.parse(e.dataTransfer.getData("text/plain"));
                } catch { return; }

                hook.pushEvent("drop_into_parent", {
                    item_id: data.id,
                    item_type: data.type
                });
            };
        }
    }
}

Hooks.TooltipUpdater = {
    mounted() {
        const templateId = this.el.dataset.tooltipTemplate;
        const template = document.getElementById(templateId);

        // Create Tippy instance directly
        if (template && window.tippy) {
            this.tippy = window.tippy(this.el, {
                content: template.innerHTML,
                allowHTML: true,
                theme: 'light-border',
                placement: 'bottom'
            });
        } else {
            console.warn('Tippy not available or template not found:', templateId);
        }
    },
    updated() {
        const templateId = this.el.dataset.tooltipTemplate;
        const template = document.getElementById(templateId);

        // Update the Tippy content with fresh template HTML
        if (template && this.tippy) {
            // Force Tippy to update by destroying and recreating
            this.tippy.destroy();
            this.tippy = window.tippy(this.el, {
                content: template.innerHTML,
                allowHTML: true,
                theme: 'light-border',
                placement: 'bottom'
            });
        }
    },
    destroyed() {
        if (this.tippy) {
            this.tippy.destroy();
        }
    }
}

Hooks.LibraryProlegomenonTOC = {
    mounted() { this.buildTOC(); },
    updated() { this.buildTOC(); },
    destroyed() {
        if (this._toc) { this._toc.remove(); this._toc = null; }
        if (this._resizeObserver) { this._resizeObserver.disconnect(); }
    },
    buildTOC() {
        const el = this.el;
        const headings = Array.from(el.querySelectorAll("h1, h2, h3"));
        if (headings.length < 2) {
            if (this._toc) { this._toc.remove(); this._toc = null; }
            return;
        }

        const slugCounts = {};
        headings.forEach(h => {
            const base = h.textContent.trim()
                .toLowerCase()
                .replace(/[^\w\s-]/g, "")
                .replace(/\s+/g, "-")
                .replace(/-+/g, "-");
            slugCounts[base] = (slugCounts[base] || 0) + 1;
            h.id = slugCounts[base] > 1 ? `${base}-${slugCounts[base]}` : base;
        });

        const items = headings.map(h => {
            const indent = (parseInt(h.tagName[1]) - 1) * 14;
            return `<li style="padding-left:${indent}px"><a class="library-toc-link" href="#${h.id}">${h.textContent.trim()}</a></li>`;
        }).join("");

        if (!this._toc) {
            this._toc = document.createElement("div");
            this._toc.className = "library-prolog-toc";
            document.body.appendChild(this._toc);
        }
        const annotationsEl = document.getElementById("folio-toc");
        const annotationsLink = annotationsEl
            ? `<div class="library-prolog-toc-footer"><a class="library-toc-link" href="#folio-toc">annotations ↓</a></div>`
            : "";
        this._toc.innerHTML = `<div class="library-prolog-toc-header"><a class="library-toc-link" href="#">↑ top</a></div><div class="library-prolog-toc-title">Contents</div><ul class="library-prolog-toc-list">${items}</ul>${annotationsLink}`;

        this.positionTOC();

        if (!this._resizeObserver) {
            this._resizeObserver = new ResizeObserver(() => this.positionTOC());
            this._resizeObserver.observe(document.documentElement);
        }
    },
    positionTOC() {
        if (!this._toc) return;
        const rect = this.el.getBoundingClientRect();
        const tocWidth = 360;
        const gap = 0;
        const rightMargin = window.innerWidth - rect.right;
        if (rightMargin < tocWidth + gap) {
            this._toc.style.display = "none";
            return;
        }
        this._toc.style.display = "block";
        this._toc.style.position = "fixed";
        this._toc.style.top = "calc(100px + 1rem)";
        this._toc.style.left = `${rect.right + gap}px`;
        this._toc.style.width = `${Math.min(tocWidth, rightMargin - gap)}px`;
    }
};

Hooks.LibraryComposer = {
    mounted() {
        this.initSortable();
        this.initShiftClick();
        this.initRangeHover();
        this.initRangeClick();
    },

    updated() {
        // Destroy the old Sortable instance before re-initializing to prevent memory leaks
        if (this.sortable) {
            this.sortable.destroy();
        }
        this.initSortable();
    },

    destroyed() {
        if (this.sortable) {
            this.sortable.destroy();
        }
        if (this._clickSuppressor) {
            this.el.removeEventListener("click", this._clickSuppressor, true);
        }
        if (this.onDocClick) {
            document.removeEventListener("click", this.onDocClick);
        }
        if (this._onMouseover) {
            document.removeEventListener("mouseover", this._onMouseover);
        }
        if (this._onMouseout) {
            document.removeEventListener("mouseout", this._onMouseout);
        }
        if (this._onRangeClick) {
            document.removeEventListener("click", this._onRangeClick, true);
        }
    },

    initSortable() {
        const list = this.el.querySelector("#composer-entry-list") || this.el;
        this.justDragged = false;

        this.sortable = new Sortable(list, {
            animation: 150,
            ghostClass: "opacity-50",
            handle: ".drag-handle",
            onStart: (event) => {
                this.justDragged = false;
                const groupId = event.item.dataset.groupId;
                // Snapshot the group's pre-drag member order so we can restore it
                // regardless of which member was grabbed.
                this.groupSnapshot = groupId
                    ? Array.from(list.querySelectorAll(`[data-group-id="${groupId}"]`))
                        .map(el => el.dataset.entryId)
                    : null;
            },
            onEnd: (event) => {
                this.justDragged = true;
                const draggedEl = event.item;
                const draggedGroupId = draggedEl.dataset.groupId;

                if (draggedGroupId && this.groupSnapshot) {
                    // Resolve snapshot IDs back to live elements (in original group order).
                    const groupEls = this.groupSnapshot
                        .map(id => list.querySelector(`[data-entry-id="${id}"]`))
                        .filter(Boolean);

                    const draggedRank = groupEls.indexOf(draggedEl);

                    // Members that originally preceded the dragged element go before it.
                    for (const el of groupEls.slice(0, draggedRank)) {
                        list.insertBefore(el, draggedEl);
                    }

                    // Members that originally followed the dragged element go after it, in order.
                    let anchor = draggedEl.nextSibling;
                    for (const el of groupEls.slice(draggedRank + 1)) {
                        list.insertBefore(el, anchor);
                        anchor = el.nextSibling;
                    }
                }

                // Collect the final order and send to server.
                const items = list.querySelectorAll("[data-entry-id]");
                const orderedIds = Array.from(items)
                    .map((el) => el.dataset.entryId)
                    .filter(Boolean)
                    .join(",");

                this.pushEvent("reorder_entries", { ids: orderedIds });
            },
        });

        // Suppress the click event that fires after a drag completes, so the
        // phx-click toggle_entry_group handler doesn't fire unintentionally.
        this._clickSuppressor = (e) => {
            if (this.justDragged) {
                this.justDragged = false;
                e.stopPropagation();
                e.preventDefault();
            }
        };
        this.el.addEventListener("click", this._clickSuppressor, true);
    },

    initShiftClick() {
        // Store the handler so it can be removed in destroyed()
        this.onDocClick = (e) => {
            const postEl = e.target.closest("[id^='browser-post-']");
            if (!postEl || !e.shiftKey) return;

            // Prevent the native phx-click from firing
            e.preventDefault();
            e.stopPropagation();

            const postId = postEl.id.replace("browser-post-", "");
            const sceneEl = postEl.closest("[data-scene-id]");
            const sceneId = sceneEl ? sceneEl.dataset.sceneId : null;

            if (postId && sceneId) {
                this.pushEvent("shift_select_post", {
                    "post-id": postId,
                    "scene-id": sceneId,
                });
            }
        };

        document.addEventListener("click", this.onDocClick);
    },

    initRangeHover() {
        this._clearRangePreview = () => {
            document.querySelectorAll(".browser-range-preview")
                .forEach(el => el.classList.remove("browser-range-preview"));
        };

        this._onMouseover = (e) => {
            const panel = document.getElementById("scene-browser-panel");
            const anchorId = panel?.dataset.rangeAnchorId;
            if (!anchorId) return;

            const postEl = e.target.closest("[id^='browser-post-']");
            if (!postEl) return;

            const sceneEl = postEl.closest("[data-scene-id]");
            if (!sceneEl) return;

            const anchorEl = document.getElementById(`browser-post-${anchorId}`);
            if (!anchorEl) return;

            const allPosts = Array.from(sceneEl.querySelectorAll("[id^='browser-post-']"));
            if (!allPosts.includes(anchorEl)) return;

            const anchorIdx = allPosts.indexOf(anchorEl);
            const hoveredIdx = allPosts.indexOf(postEl);
            const start = Math.min(anchorIdx, hoveredIdx);
            const end = Math.max(anchorIdx, hoveredIdx);

            allPosts.forEach((el, i) => {
                el.classList.toggle("browser-range-preview", i >= start && i <= end);
            });
        };

        this._onMouseout = (e) => {
            // Only clear when leaving a post row entirely (not moving between children)
            if (!e.relatedTarget?.closest("[id^='browser-post-']")) {
                this._clearRangePreview();
            }
        };

        document.addEventListener("mouseover", this._onMouseover);
        document.addEventListener("mouseout", this._onMouseout);
    },

    initRangeClick() {
        this._onRangeClick = (e) => {
            const panel = document.getElementById("scene-browser-panel");
            const anchorId = panel?.dataset.rangeAnchorId;
            if (!anchorId) return;

            // Let shift-clicks fall through to the shift-select handler
            if (e.shiftKey) return;

            // Let clicks on the FROM button through (so it can toggle the anchor)
            if (e.target.closest("[data-from-btn]")) return;

            const postEl = e.target.closest("[id^='browser-post-']");
            if (!postEl) return;

            e.preventDefault();
            e.stopPropagation();

            this._clearRangePreview();

            const postId = postEl.id.replace("browser-post-", "");
            const sceneEl = postEl.closest("[data-scene-id]");
            const sceneId = sceneEl?.dataset.sceneId;

            if (postId && sceneId) {
                this.pushEvent("add_range", {
                    "from-post-id": anchorId,
                    "to-post-id": postId,
                    "scene-id": sceneId,
                });
            }
        };

        // Capture phase fires before LiveView's phx-click delegation
        document.addEventListener("click", this._onRangeClick, true);
    },
}

Hooks.LibrarySceneTooltip = {
    mounted() { this.initTooltips(); },
    updated() { this.initTooltips(); },

    initTooltips() {
        if (!window.tippy) return;

        this.el.querySelectorAll("[data-scene-name]").forEach(el => {
            if (el._tippy) el._tippy.destroy();

            const sceneName = el.dataset.sceneName;
            const sceneSlug = el.dataset.sceneSlug || "";

            const wrap = document.createElement("div");
            wrap.className = "library-scene-tooltip";

            const label = document.createElement("span");
            label.textContent = "from: ";

            if (sceneSlug && /^[a-z0-9-]+$/.test(sceneSlug)) {
                const a = document.createElement("a");
                a.href = "/scenes/archives/" + sceneSlug;
                a.textContent = sceneName;
                wrap.append(label, a);
            } else {
                const name = document.createElement("span");
                name.textContent = sceneName;
                wrap.append(label, name);
            }

            window.tippy(el, {
                content: wrap,
                allowHTML: true,
                interactive: !!sceneSlug,
                theme: "library-scene",
                trigger: "mouseenter",
                placement: "left",
                delay: [300, 0]
            });
        });
    }
};

Hooks.CardReferenceTooltip = {
    _initTooltips() {
        const links = this.el.querySelectorAll('a.card-reference[data-card-img]');
        links.forEach(link => {
            if (link._cardRefInit) return;
            link._cardRefInit = true;
            link.addEventListener('click', e => e.stopPropagation());
            const imgSrc = link.getAttribute('data-card-img');
            if (imgSrc && window.tippy) {
                window.tippy(link, {
                    content: `<img src="${imgSrc}" class="card-reference-tooltip-img" />`,
                    allowHTML: true,
                    placement: 'top',
                    delay: [200, 0],
                    theme: 'card-reference'
                });
            }
        });
    },
    mounted() { this._initTooltips(); },
    updated() { this._initTooltips(); }
}

Hooks.MusicPlayer = {
    mounted() {
        const MP = "[MusicPlayer]";
        const audio = document.getElementById("audio-player");
        const volumeControl = document.getElementById("volume-control");
        const songTitle = document.getElementById("song-title");
        const queuedBy = document.getElementById("queued-by");
        const queueList = document.getElementById("queue-list");
        const manualPlayBtn = document.getElementById("manual-play-btn");

        console.log(MP, "Hook mounted");

        // Restore volume from localStorage first, before any async stuff can interfere
        const savedVolume = localStorage.getItem("volume");
        const userVolume = savedVolume !== null ? parseFloat(savedVolume) : 0.5;
        audio.volume = userVolume;
        volumeControl.value = userVolume * 100;
        console.log(MP, "Volume restored from localStorage:", {
            raw: savedVolume, parsed: userVolume, slider: volumeControl.value
        });

        // Cross-tab coordination: only one tab should produce audio.
        // We track this with a flag rather than zeroing volume, so the
        // user's chosen volume is never lost.
        this.isMainTab = true;
        this.channel = new BroadcastChannel('strangepaths_music');

        // Small delay before pinging — gives the old hook's destroyed()
        // time to close its channel during same-tab LiveView navigation,
        // so we don't get a pong from ourselves.
        setTimeout(() => {
            console.log(MP, "Sending cross-tab ping");
            this.channel.postMessage({ type: 'ping' });
        }, 50);

        this.channel.onmessage = (event) => {
            if (event.data.type === 'pong') {
                // Another tab is already playing — mute audio output
                // but keep the volume slider at the user's saved value
                console.log(MP, "Received pong — another tab is active, muting audio output (slider stays at user value)");
                this.isMainTab = false;
                audio.volume = 0;
                manualPlayBtn?.classList.remove("hidden");
            } else if (event.data.type === 'ping') {
                // A new tab is asking if anyone is here — respond
                console.log(MP, "Received ping from another tab, responding with pong");
                this.channel.postMessage({ type: 'pong' });
            }
        };

        // After the ping timeout, if we're still main tab, apply saved volume
        setTimeout(() => {
            if (this.isMainTab) {
                audio.volume = userVolume;
                console.log(MP, "Confirmed main tab — volume set to", userVolume);
            } else {
                console.log(MP, "Confirmed secondary tab — audio muted, user volume preserved as", userVolume);
            }
        }, 150);

        manualPlayBtn.classList.add("hidden"); // hide by default, show if needed
        manualPlayBtn.addEventListener("click", () => {
            this.isMainTab = true;
            const vol = localStorage.getItem("volume");
            const restoreVol = vol !== null ? parseFloat(vol) : 0.5;
            audio.volume = restoreVol;
            volumeControl.value = restoreVol * 100;
            console.log(MP, "Manual play clicked — claiming main tab, restoring volume to", restoreVol);
            audio.play();
            manualPlayBtn.classList.add("hidden");
        });

        // Track the current song ID
        let currentSongId = null;

        // Progress bar (read-only, just for display)
        audio.addEventListener("timeupdate", () => {
            const progress = (audio.currentTime / audio.duration) * 100;
            const progressFill = document.getElementById("progress-fill");
            if (progressFill) {
                progressFill.style.width = `${progress || 0}%`;
            }
        });

        // Volume control
        volumeControl.addEventListener("input", (e) => {
            const volume = e.target.value / 100;
            audio.volume = volume;
            localStorage.setItem("volume", volume);
            console.log(MP, "Volume slider changed:", volume);

            if (volume == 0) {
                manualPlayBtn.classList.remove("hidden");
            }
        });

        // Handle incoming broadcasts
        this.handleEvent("play_song", ({ song_id, title, link, queued_by, start_position }) => {
            console.log(MP, "Received play_song:", {
                song_id, title, queued_by, start_position,
                isMainTab: this.isMainTab, audioVolume: audio.volume
            });
            currentSongId = song_id;
            audio.src = link;
            audio.load(); // Force browser to start loading the new source

            if (!this.isMainTab) {
                // We're a secondary tab — show manual play button instead of autoplaying
                console.log(MP, "Secondary tab — showing manual play button, not autoplaying");
                manualPlayBtn?.classList.remove("hidden");
            } else {
                // Seek after metadata is available, then play
                const startPlayback = () => {
                    if (start_position) {
                        audio.currentTime = start_position;
                    }
                    audio.play().catch(err => {
                        console.warn(MP, "Autoplay blocked:", err.message);
                        manualPlayBtn?.classList.remove("hidden");
                    });
                };

                if (audio.readyState >= 1) {
                    // Metadata already loaded (cached), seek and play immediately
                    console.log(MP, "Primary tab — metadata ready, playing immediately");
                    startPlayback();
                } else {
                    // Wait for metadata so the seek is reliable, then play
                    console.log(MP, "Primary tab — waiting for metadata before playing");
                    audio.addEventListener('loadedmetadata', () => {
                        console.log(MP, "Metadata loaded, starting playback");
                        startPlayback();
                    }, { once: true });
                }
            }

            songTitle.textContent = title;
            queuedBy.textContent = `Queued by ${queued_by}`;
        });

        // When queue updates
        this.handleEvent("queue_update", ({ now_playing, queue, queue_length }) => {
            console.log(MP, "Queue update:", { now_playing, queue_length, items: queue.length });
            if (queueList) {
                queueList.innerHTML = queue.map((item, i) =>
                    `<li>${i + 1}. ${item.title} (by ${item.queued_by})</li>`
                ).join('');
            }
        });

        this.handleEvent("stopped", () => {
            console.log(MP, "Received stop — pausing audio, clearing source");
            audio.pause();
            audio.src = "";
            currentSongId = null;
        });

        // Auto-advance when song ends
        audio.addEventListener("ended", () => {
            console.log(MP, "Song ended, currentSongId:", currentSongId);
            if (currentSongId) {
                console.log(MP, "Pushing song_ended event to server");
                this.pushEvent("song_ended", { song_id: currentSongId });
            }
        });

        // Log audio element errors for debugging playback issues
        audio.addEventListener("error", () => {
            const err = audio.error;
            console.error(MP, "Audio element error:", {
                code: err?.code, message: err?.message,
                src: audio.src, currentSongId
            });
        });

        audio.addEventListener("stalled", () => {
            console.warn(MP, "Audio stalled — network may be slow", {
                src: audio.src, currentTime: audio.currentTime, readyState: audio.readyState
            });
        });

        audio.addEventListener("waiting", () => {
            console.log(MP, "Audio waiting for data (buffering)", {
                currentTime: audio.currentTime, readyState: audio.readyState
            });
        });
    },

    destroyed() {
        console.log("[MusicPlayer]", "Hook destroyed — closing BroadcastChannel");
        if (this.channel) {
            this.channel.close();
        }
    }

};

Hooks.ActivityNotifier = {
  mounted() {
    // ---- config ----
    this.COALESCE_DEBOUNCE_MS = 1500;   // wait for a burst to settle
    this.COALESCE_MAX_MS = 12000;       // …but never hold a cue longer than this
    this.TOAST_TTL_MS = 6000;
    this.TOAST_CAP = 4;

    this.SOUNDS = {
      scene: "/audio/notif/scene.mp3",
      library: "/audio/notif/library.mp3",
      bbs: "/audio/notif/bbs.mp3",
      rumor: "/audio/notif/rumor.mp3",
    };
    this.NOUN = {
      scene: "post", library: "update", bbs: "post", rumor: "node",
    };
    this.SOURCE_LABEL = {
      scene: "Scene", library: "Library", bbs: "Linkpearl", rumor: "Rumor map",
    };

    this.audio = {};
    Object.keys(this.SOUNDS).forEach((s) => {
      const a = new Audio(this.SOUNDS[s]);
      a.preload = "auto";
      a.volume = 0.5;
      this.audio[s] = a;
    });

    this.pending = {};        // source -> { count, payload, timer, maxTimer }
    this.isPrimary = false;
    this._toastRoot = null;

    // ---- multi-tab primary election (AC7.3, AC7.4, AC7.6) ----
    // ONE request. Its callback runs only once this tab actually holds the lock;
    // inside it we mark ourselves primary and return a promise that resolves only
    // on destroyed() — holding the lock (and primary status) until the tab closes,
    // at which point a queued tab's callback runs and it becomes primary (AC7.4).
    this._releasePrimary = null;
    if (navigator.locks && typeof navigator.locks.request === "function") {
      navigator.locks
        .request("sp_notif_primary", { mode: "exclusive" }, () => {
          this.isPrimary = true;
          return new Promise((resolve) => { this._releasePrimary = resolve; });
        })
        .catch(() => { this.isPrimary = true; }); // lock machinery failed → act anyway
    } else {
      this.isPrimary = true; // ~4% of browsers, AC7.6 — every tab acts
    }

    // ---- receive server events ----
    this.handleEvent("activity", (payload) => this.onActivity(payload));
  },

  destroyed() {
    if (this._releasePrimary) this._releasePrimary(); // frees the Web Lock → next tab promoted
    Object.values(this.pending).forEach((p) => {
      clearTimeout(p.timer); clearTimeout(p.maxTimer);
    });
  },

  currentContext() {
    const el = document.querySelector("[data-notif-context]");
    return el ? el.getAttribute("data-notif-context") : null;
  },

  onActivity(payload) {
    if (!this.isPrimary) return;                       // AC7.3

    // AC4.4: viewing the event's own source with the tab focused -> nothing.
    if (payload.context_key && payload.context_key === this.currentContext() && document.hasFocus()) {
      return;
    }

    const source = payload.source;
    const st = this.pending[source] || { count: 0, payload: null, timer: null, maxTimer: null };
    st.count += 1;
    st.payload = payload;
    clearTimeout(st.timer);
    st.timer = setTimeout(() => this.fire(source), this.COALESCE_DEBOUNCE_MS);
    if (!st.maxTimer) {
      st.maxTimer = setTimeout(() => this.fire(source), this.COALESCE_MAX_MS);
    }
    this.pending[source] = st;
  },

  fire(source) {
    const st = this.pending[source];
    if (!st) return;
    clearTimeout(st.timer); clearTimeout(st.maxTimer);
    delete this.pending[source];

    const p = st.payload;
    const count = st.count;
    const cues = p.cues || {};
    const noun = this.NOUN[source] || "update";
    const label = this.SOURCE_LABEL[source] || "Activity";
    const headline =
      count > 1
        ? `${count} new ${noun}s in ${p.title}`
        : (p.title ? `${p.title}` : "New activity");
    const body = count > 1 ? "" : (p.excerpt || "");
    // Author is only meaningful for a single event; a coalesced burst may be
    // several people, so drop the name there.
    const who = count === 1 && p.actor_name ? p.actor_name : null;
    // Toast: small "SOURCE · Author" line above the title.
    const contextLine = who ? `${label} · ${who}` : label;
    // An OS notification has only title + body: fold the source into the title
    // and the author into the body.
    const notifTitle = `${label} · ${headline}`;
    const notifBody = who && body ? `${who}: ${body}` : (body || who || "");

    // AC4.1 / AC4.6: sound, with rejected play() swallowed.
    if (cues.sound && this.audio[source]) {
      try {
        this.audio[source].currentTime = 0;
        const pr = this.audio[source].play();
        if (pr && pr.catch) pr.catch(() => {});
      } catch (_e) { /* ignore */ }
    }

    const hidden = document.hidden;

    if (cues.web && hidden && typeof window.Notification !== "undefined" && Notification.permission === "granted") {
      // AC4.2
      try {
        const n = new Notification(notifTitle, { body: notifBody, tag: source, renotify: false, data: { url: p.url } });
        n.onclick = (ev) => {
          ev.preventDefault();
          window.focus();
          if (p.url) window.location = p.url;
          n.close();
        };
      } catch (_e) {
        this.toast(contextLine, headline, body, p.url, source); // iOS Safari etc.
      }
    } else if (cues.web && !hidden) {
      // AC4.3
      this.toast(contextLine, headline, body, p.url, source);
    } else if (cues.sound && !hidden) {
      // AC4.5 — sound-only pref, focused, elsewhere: also show a toast so the
      // viewer knows what the sound was.
      this.toast(contextLine, headline, body, p.url, source);
    }
    // (cues.sound && hidden && !cues.web) -> sound only, no visual. Intentional.
  },

  ensureToastRoot() {
    if (this._toastRoot && document.body.contains(this._toastRoot)) return this._toastRoot;
    const root = document.createElement("div");
    root.className = "notif-toast-stack";
    root.id = "notif-toast-stack";
    document.body.appendChild(root);
    this._toastRoot = root;
    return root;
  },

  toast(context, title, body, url, source) {
    const root = this.ensureToastRoot();
    while (root.children.length >= this.TOAST_CAP) root.removeChild(root.firstChild);

    const el = document.createElement(url ? "a" : "div");
    el.className = "notif-toast";
    if (source) el.dataset.source = source;
    if (url) { el.href = url; }
    el.innerHTML =
      (context ? `<span class="notif-toast-source"></span>` : "") +
      `<span class="notif-toast-title"></span>` +
      (body ? `<span class="notif-toast-body"></span>` : "");
    if (context) el.querySelector(".notif-toast-source").textContent = context;
    el.querySelector(".notif-toast-title").textContent = title;
    if (body) el.querySelector(".notif-toast-body").textContent = body;

    const kill = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    el.addEventListener("click", (e) => { if (!url) e.preventDefault(); kill(); });
    setTimeout(kill, this.TOAST_TTL_MS);
    root.appendChild(el);
  },
};


Hooks.PinnedScenes = {
    mounted() {
        const stored = localStorage.getItem('pinnedSceneIds');
        const ids = stored ? JSON.parse(stored) : [];
        this.pushEvent("restore_pinned_scenes", { ids: ids });

        this.handleEvent("update_pinned_scenes", ({ ids }) => {
            localStorage.setItem('pinnedSceneIds', JSON.stringify(ids));
        });
    }
}

Hooks.TemenosMoveReporter = {
    mounted() {
        canvas = document.getElementById("temenos");
        this.el.addEventListener("mousemove", e => {
            this.pushEvent("move", getMousePosition(canvas, e));
        });
    }
}

Hooks.Temenos = {
    menuIds: ["avatarmenu", "temenosmenu", "cardmenu", "amountSubmenu"],
    removeMenu(id) {
        var el = document.getElementById(id);
        if (el) { el.remove(); }
    },
    clearMenus() {
        this.menuIds.forEach(id => this.removeMenu(id));
    },
    mounted() {
        this.handleEvent("loadAvatarMenu", e => {
            this.removeMenu("avatarmenu");
            var template = document.getElementById('avatarmenuTemplate');
            var a = template.cloneNode(true);
            a.id = "avatarmenu";
            a.style.position = "fixed";
            a.style.height = 400 + "px";
            a.style.left = e.x + "px";
            a.style.top = e.y + "px";
            document.body.appendChild(a);
            // thus positioned, build an avatar menu around it
            var avatarmenu = new wheelnav('avatarmenu');
            avatarmenu.selectedNavItemIndex = null;
            avatarmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
            avatarmenu.navAngle = 270;
            avatarmenu.titleHeight = 40;
            avatarmenu.hoverPercent = 1.0;
            avatarmenu.animateeffect = "none";
            avatarmenu.clickModeRotate = false;
            avatarmenu.colors = [
                '#b11c98', // hand
                '#f5f5f5', // move
                '#CC6644', // stress
                '#c1c76f', // pierce
                '#66CC44', // recover
                '#CCCCCC', // defend
                '#FF5555', // delete
            ];
            avatarmenu.wheelRadius = avatarmenu.wheelRadius * 0.83;
            avatarmenu.createWheel(['📖', '➡️', '⚔️', '🏹', '➕', '🛡️', '✖️']);
            avatarmenu.navItems[0].navigateFunction = () => menuClick('avatarHand');
            avatarmenu.navItems[1].navigateFunction = () => menuClick('avatarMove');
            avatarmenu.navItems[2].navigateFunction = () => menuClick('avatarStress');
            avatarmenu.navItems[3].navigateFunction = () => menuClick('avatarPierce');
            avatarmenu.navItems[4].navigateFunction = () => menuClick('avatarRecover');
            avatarmenu.navItems[5].navigateFunction = () => menuClick('avatarDefend');
            avatarmenu.navItems[6].navigateFunction = () => menuClick('avatarDelete');
            avatarmenu.setTooltips(['Hand', 'Move', 'Stress', 'Pierce', 'Recover', 'Defend', 'Delete']);
        })

        this.handleEvent("loadTemenosMenu", e => {
            this.removeMenu("temenosmenu");
            var template = document.getElementById('temenosmenuTemplate');
            var a = template.cloneNode(true);
            a.id = "temenosmenu";
            a.style.position = "fixed";
            a.style.height = 400 + "px";
            a.style.left = e.x + "px";
            a.style.top = e.y + "px";
            document.body.appendChild(a);
            var temenosmenu = new wheelnav('temenosmenu');
            temenosmenu.selectedNavItemIndex = null;
            temenosmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
            temenosmenu.navAngle = 270;
            temenosmenu.titleHeight = 40;
            temenosmenu.hoverPercent = 1.3;
            temenosmenu.clickModeRotate = false;
            temenosmenu.wheelRadius = temenosmenu.wheelRadius * 0.83;
            if (e.gm) {
                if (e.current_showhide) {
                    // GM avatars are SHOWN, button should HIDE them
                    temenosmenu.createWheel(['➕', '📍', '🙈', '🎯']);
                    temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
                    temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
                    temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosToggleHide");
                    temenosmenu.navItems[3].navigateFunction = () => menuClick("temenosTarget");
                    temenosmenu.setTooltips(['Place Avatar', 'Counters', 'GM Screen', 'Target']);
                } else {
                    // GM avatars are HIDDEN, button should SHOW them
                    temenosmenu.createWheel(['➕', '📍', '👁️', '🎯']);
                    temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
                    temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
                    temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosToggleHide");
                    temenosmenu.navItems[3].navigateFunction = () => menuClick("temenosTarget");
                    temenosmenu.setTooltips(['Place Avatar', 'Counters', 'Reveal', 'Target']);
                }
            } else {
                // don't show show/hide button at all
                temenosmenu.createWheel(['➕', '📍', '🎯']);
                temenosmenu.navItems[0].navigateFunction = () => menuClick("temenosPlace");
                temenosmenu.navItems[1].navigateFunction = () => menuClick("temenosCounter");
                temenosmenu.navItems[2].navigateFunction = () => menuClick("temenosTarget");
                temenosmenu.setTooltips(['Place Avatar', 'Counters', 'Target']);
            }
        })

        this.handleEvent("loadCardMenu", e => {
            this.removeMenu("cardmenu");
            var template = document.getElementById('cardmenuTemplate');
            var a = template.cloneNode(true);
            a.id = "cardmenu";
            a.style.position = "fixed";
            a.style.height = 400 + "px";
            a.style.left = e.x + "px";
            a.style.top = e.y + "px";
            document.body.appendChild(a);
            var cardmenu = new wheelnav('cardmenu');
            cardmenu.selectedNavItemIndex = null;
            cardmenu.slicePathFunction = slicePath().MenuSliceWithoutLine;
            cardmenu.navAngle = 270;
            cardmenu.titleHeight = 40;
            cardmenu.hoverPercent = 1.0;
            cardmenu.animateeffect = "none";
            cardmenu.clickModeRotate = false;
            cardmenu.wheelRadius = cardmenu.wheelRadius * 0.83;
            cardmenu.colors = [
                '#5555FF', // discard
                '#f5f5f5', // move
                '#2D9E46', // copy
                '#000000', // to deck
                '#000000', // to top of deck
                '#b11c98', // to hand
                '#FF5555', // destroy
            ];
            cardmenu.createWheel(['🗑️', '➡️', '↔️', '📘', '👑📘', '📖', '✖️']);
            cardmenu.navItems[0].navigateFunction = () => menuClick("cardDiscard");
            cardmenu.navItems[1].navigateFunction = () => menuClick("cardMove");
            cardmenu.navItems[2].navigateFunction = () => menuClick("cardCopy");
            cardmenu.navItems[3].navigateFunction = () => menuClick("cardToDeck");
            cardmenu.navItems[4].navigateFunction = () => menuClick("cardToTopDeck");
            cardmenu.navItems[5].navigateFunction = () => menuClick("cardToHand");
            cardmenu.navItems[6].navigateFunction = () => menuClick("cardDestroy");
            cardmenu.setTooltips(['Discard', 'Move', 'Copy', 'Add To Deck', 'Add To Top Of Deck', 'Add To Hand', 'Destroy']);
        })

        this.handleEvent("loadAmountSubmenu", e => {
            this.removeMenu("amountSubmenu");
            var template = document.getElementById('amountSubmenuTemplate');
            var submenu = template.cloneNode(true);
            submenu.id = "amountSubmenu";
            submenu.style.position = "fixed";
            submenu.style.height = 500 + "px";
            submenu.style.left = (e.x - 305) + "px";
            submenu.style.top = (e.y - 55) + "px";
            document.body.appendChild(submenu);
            var amountSubmenu = new wheelnav('amountSubmenu');
            amountSubmenu.slicePathFunction = slicePath().StarSlice;
            // can we find out WHICH submenu we're invoking?
            var baseColor;
            var variance;
            var angle;
            switch (e.type) {
                case "Defend":
                    baseColor = "#CCCCCC"
                    variance = 10;
                    angle = 160;
                    break;

                case "Recover":
                    baseColor = "#66CC44"
                    variance = 30;
                    angle = 110;
                    break;

                case "Stress":
                    baseColor = "#CC6644"
                    variance = 20;
                    angle = 10;
                    break;

                case "Pierce":
                    baseColor = "#c1c76f"
                    variance = 30;
                    angle = 60;
                    break;

                default:
                    baseColor = "#222222"
                    variance = 0;
                    angle = 0;
                    break;
            }
            amountSubmenu.colors = [];
            for (let i = 0; i < 10; i++) {
                amountSubmenu.colors.push(...[randomCloseColor(baseColor, variance)]);
            }
            amountSubmenu.hoverPercent = 1.3;
            amountSubmenu.animateeffect = "linear";
            amountSubmenu.animatetime = 300;
            amountSubmenu.clickModeRotate = false;
            amountSubmenu.navAngle = angle;
            amountSubmenu.sliceSelectedAttr = {};
            amountSubmenu.lineSelectedAttr = {};
            amountSubmenu.titleSelectedAttr = {};
            amountSubmenu.wheelRadius = amountSubmenu.wheelRadius * 0.65;
            amountSubmenu.selectedNavItemIndex = null;
            amountSubmenu.createWheel(['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ']);
            for (let i = 0; i < amountSubmenu.navItems.length; i++) {
                amountSubmenu.navItems[i].navigateFunction = (function (index) {
                    return function () {
                        menuClick("amount" + (index + 1));
                    };
                })(i);
            }
            amountSubmenu.setTooltips(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
        })

        this.handleEvent("drawLeaderLine", e => {
            lineOpts = { hide: true, gradient: true, startPlugColor: 'rgba(90, 90, 255, 0.8', endPlugColor: 'rgba(255, 30, 100, 1.0)', dash: { animation: true } }
            var line = new LeaderLine(document.getElementById(e.src), document.getElementById(e.tgt), lineOpts)
            line.show("draw");
            setTimeout(() => {
                line.hide("fade");
                setTimeout(() => {
                    line.remove();
                }, 1000);
            }, 10000);
        })

        this.el.addEventListener("menuClick", e => {
            this.pushEvent("menuClick", { e: e.detail })
        })

        this.handleEvent("unloadAvatarMenu", () => this.removeMenu('avatarmenu'))

        this.handleEvent("unloadTemenosMenu", () => this.removeMenu('temenosmenu'))

        this.handleEvent("unloadCardMenu", () => this.removeMenu('cardmenu'))

        this.handleEvent("unloadAmountSubmenu", () => this.removeMenu('amountSubmenu'))

        this.pushEvent("context", this.el.getBoundingClientRect());

        this.el.addEventListener("click", e => {
            this.pushEvent("click", getMousePosition(this.el, e))
        })

        this.el.addEventListener("mousemove", e => {
            this.pushEvent("move", getMousePosition(this.el, e))
        })

        // draw two equally-spaced vertical lines on the canvas for Lanes
        var ctx = this.el.getContext("2d");
        ctx.strokeStyle = "black";
        ctx.lineWidth = 1;
        ctx.moveTo(200, 0);
        ctx.lineTo(200, 200);
        ctx.moveTo(100, 0);
        ctx.lineTo(100, 200);
        ctx.stroke();
    },
    destroyed() {
        this.clearMenus();
    }
}

// Rumor Map Hooks
Hooks.RumorMapViewport = {
    mounted() {
        let isPanning = false;
        let hasDragged = false;
        let startX, startY;
        let mouseDownX, mouseDownY;
        const world = document.getElementById('rumor-map-world');

        // Touch state tracking
        let touchState = {
            isPanning: false,
            isPinching: false,
            startDistance: null,
            startZoom: 1,
            lastTouch: null
        };

        // Helper function to calculate distance between two touch points
        const getTouchDistance = (touch1, touch2) => {
            return Math.hypot(
                touch1.clientX - touch2.clientX,
                touch1.clientY - touch2.clientY
            );
        };

        // Store current zoom value (parsed from inline style, avoiding getComputedStyle)
        this.getCurrentZoom = () => {
            const transformMatch = world.style.transform.match(/scale\(([\d.]+)\)/);
            return transformMatch ? parseFloat(transformMatch[1]) : 1;
        };

        // Send viewport dimensions to server for proper centering
        const rect = this.el.getBoundingClientRect();
        this.pushEvent('set_viewport_dimensions', {
            width: rect.width,
            height: rect.height
        });

        // Zoom with mouse wheel - follow cursor
        this.el.addEventListener('wheel', (e) => {
            e.preventDefault();

            const rect = this.el.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const delta = e.deltaY > 0 ? 0.9 : 1.1;

            this.pushEvent('zoom', {
                delta: delta,
                mouseX: mouseX,
                mouseY: mouseY
            });
        });

        // Pan with click-drag on background
        this.el.addEventListener('mousedown', (e) => {
            // Let the RumorMap hook claim this first (e.g. starting a waypoint drag while
            // editing a connection's path) — if it does, don't also start panning.
            const canvasEl = document.getElementById('rumor-map-connections');
            if (canvasEl && canvasEl.__rumorClaimPointer && canvasEl.__rumorClaimPointer('mousedown', e)) {
                return;
            }

            // Only pan if clicking the viewport or world div (not nodes)
            if (e.target === this.el || e.target.id === 'rumor-map-world') {
                isPanning = true;
                hasDragged = false;
                startX = e.clientX;
                startY = e.clientY;
                mouseDownX = e.clientX;
                mouseDownY = e.clientY;
                this.el.style.cursor = 'grabbing';
            }
        });

        this.el.addEventListener('mousemove', (e) => {
            if (isPanning) {
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;

                // If we've moved more than 3 pixels, consider it a drag
                if (Math.abs(e.clientX - mouseDownX) > 3 || Math.abs(e.clientY - mouseDownY) > 3) {
                    hasDragged = true;
                }

                startX = e.clientX;
                startY = e.clientY;
                this.pushEvent('pan', { dx: dx, dy: dy });
            }
        });

        const endPan = () => {
            isPanning = false;
            this.el.style.cursor = 'default';

            // Reset drag flag after a short delay to prevent click event
            setTimeout(() => {
                hasDragged = false;
            }, 50);
        };

        this.el.addEventListener('mouseup', endPan);
        this.el.addEventListener('mouseleave', endPan);

        // Click empty space - either create node (Shift+Click) or deselect (plain click)
        this.el.addEventListener('click', (e) => {
            // Let the RumorMap hook claim this first (line menu, exiting path-edit mode, or a
            // click that just finished a waypoint drag) — if it does, skip deselect/create-node.
            const canvasEl = document.getElementById('rumor-map-connections');
            if (canvasEl && canvasEl.__rumorClaimPointer && canvasEl.__rumorClaimPointer('click', e)) {
                return;
            }

            // Only handle clicks on viewport or world (not nodes or buttons) AND we didn't just drag
            if ((e.target === this.el || e.target.id === 'rumor-map-world') && !hasDragged) {
                if (e.shiftKey) {
                    // Shift+Click to create node
                    const rect = this.el.getBoundingClientRect();

                    // Parse pan/zoom from inline style (more reliable than getComputedStyle in Chrome)
                    const transformMatch = world.style.transform.match(/translate3d\(([^,]+)px,\s*([^,]+)px,\s*[^)]+\)\s*scale\(([\d.]+)\)/);
                    if (!transformMatch) return;

                    const panX = parseFloat(transformMatch[1]);
                    const panY = parseFloat(transformMatch[2]);
                    const zoom = parseFloat(transformMatch[3]);

                    // Convert screen to world coordinates (in pixels)
                    const screenX = e.clientX - rect.left;
                    const screenY = e.clientY - rect.top;

                    const worldX = (screenX - panX) / zoom;
                    const worldY = (screenY - panY) / zoom;

                    // Send pixel coordinates (infinite canvas - no bounds checking)
                    this.pushEvent('create_node', { x: worldX, y: worldY });
                } else {
                    // Plain click to deselect
                    this.pushEvent('deselect_node', {});
                }
            }
        });

        // Touch event handlers for mobile support
        this.el.addEventListener('touchstart', (e) => {
            const touchCount = e.touches.length;

            if (touchCount === 1) {
                // Single finger - start panning (if touching viewport/world)
                if (e.target === this.el || e.target.id === 'rumor-map-world') {
                    touchState.isPanning = true;
                    touchState.lastTouch = {
                        clientX: e.touches[0].clientX,
                        clientY: e.touches[0].clientY
                    };
                }
            } else if (touchCount === 2) {
                // Two fingers - start pinch zoom
                touchState.isPinching = true;
                touchState.isPanning = false; // Cancel any pan
                touchState.startDistance = getTouchDistance(e.touches[0], e.touches[1]);
                touchState.startZoom = this.getCurrentZoom();
                e.preventDefault();
            }
        }, { passive: false });

        this.el.addEventListener('touchmove', (e) => {
            if (touchState.isPanning && e.touches.length === 1) {
                // Single finger pan
                const touch = e.touches[0];
                const dx = touch.clientX - touchState.lastTouch.clientX;
                const dy = touch.clientY - touchState.lastTouch.clientY;

                touchState.lastTouch = {
                    clientX: touch.clientX,
                    clientY: touch.clientY
                };

                this.pushEvent('pan', { dx, dy });
                e.preventDefault();
            } else if (touchState.isPinching && e.touches.length === 2) {
                // Two finger pinch zoom
                const currentDistance = getTouchDistance(e.touches[0], e.touches[1]);
                const scale = currentDistance / touchState.startDistance;

                // Calculate center point between fingers (zoom focal point)
                const rect = this.el.getBoundingClientRect();
                const centerX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
                const centerY = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;

                // Calculate delta for zoom (convert scale ratio to zoom factor)
                const newZoom = touchState.startZoom * scale;
                const currentZoom = this.getCurrentZoom();
                const delta = newZoom / currentZoom;

                this.pushEvent('zoom', {
                    delta: delta,
                    mouseX: centerX,
                    mouseY: centerY
                });
                e.preventDefault();
            }
        }, { passive: false });

        this.el.addEventListener('touchend', (e) => {
            if (e.touches.length === 0) {
                // All fingers lifted
                touchState.isPanning = false;
                touchState.isPinching = false;
            } else if (e.touches.length === 1 && touchState.isPinching) {
                // Went from 2 fingers to 1 - resume panning
                touchState.isPinching = false;
                touchState.isPanning = true;
                touchState.lastTouch = {
                    clientX: e.touches[0].clientX,
                    clientY: e.touches[0].clientY
                };
            }
        });

        this.el.addEventListener('touchcancel', () => {
            // Touch interrupted - reset all touch state
            touchState.isPanning = false;
            touchState.isPinching = false;
        });

        // Handle CSS transitions - update LeaderLines during animation
        let animationFrameId = null;

        const updateLinesDuringTransition = () => {
            // Dispatch event to update all line positions
            window.dispatchEvent(new CustomEvent('viewport-transformed'));

            // Continue updating while transition is active
            animationFrameId = requestAnimationFrame(updateLinesDuringTransition);
        };

        // Listen for transition start
        world.addEventListener('transitionstart', (e) => {
            if (e.propertyName === 'transform') {
                // Start animation loop
                updateLinesDuringTransition();
            }
        });

        // Listen for transition end
        world.addEventListener('transitionend', (e) => {
            if (e.propertyName === 'transform') {
                // Stop animation loop
                if (animationFrameId) {
                    cancelAnimationFrame(animationFrameId);
                    animationFrameId = null;
                }
                // Final update
                window.dispatchEvent(new CustomEvent('viewport-transformed'));
            }
        });
    },

    updated() {
        // Whenever LiveView updates the viewport (pan/zoom changes), update line positions
        window.dispatchEvent(new CustomEvent('viewport-transformed'));
    }
}

Hooks.RumorMapNode = {
    mounted() {
        let isDragging = false;
        let startX, startY;
        let initialNodeX, initialNodeY;

        const dragHandle = this.el.querySelector('.node-drag-handle');
        const isAnchor = this.el.dataset.isAnchor === 'true';

        // Change cursor for anchors
        if (isAnchor) {
            dragHandle.style.cursor = 'default';
        }

        dragHandle.addEventListener('mousedown', (e) => {
            // Don't allow dragging anchor nodes
            if (isAnchor) {
                return;
            }

            // Only start drag if clicking directly on the handle (not buttons)
            if (e.target === dragHandle || e.target.closest('.node-drag-handle') === dragHandle) {
                isDragging = true;
                e.stopPropagation(); // Prevent map panning

                startX = e.clientX;
                startY = e.clientY;

                // Get current position
                initialNodeX = parseFloat(this.el.style.left) || 0;
                initialNodeY = parseFloat(this.el.style.top) || 0;

                this.el.classList.add('dragging');
                dragHandle.style.cursor = 'grabbing';
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                e.preventDefault();

                // Calculate delta in screen space
                const dx = e.clientX - startX;
                const dy = e.clientY - startY;

                // Get world transform to account for zoom
                const world = document.getElementById('rumor-map-world');
                // Parse zoom from inline style (more reliable than getComputedStyle in Chrome)
                const transformMatch = world.style.transform.match(/scale\(([\d.]+)\)/);
                const zoom = transformMatch ? parseFloat(transformMatch[1]) : 1;

                // Delta in pixels (accounting for zoom)
                const deltaXPixels = dx / zoom;
                const deltaYPixels = dy / zoom;

                // New position in pixels (no constraints - infinite canvas)
                const newX = initialNodeX + deltaXPixels;
                const newY = initialNodeY + deltaYPixels;

                // Update position immediately for smooth dragging
                this.el.style.left = `${newX}px`;
                this.el.style.top = `${newY}px`;

                // Update initialNodeX/Y for next move event
                initialNodeX = newX;
                initialNodeY = newY;
                startX = e.clientX;
                startY = e.clientY;

                // Update LeaderLines
                window.dispatchEvent(new CustomEvent('node-moved', {
                    detail: { nodeId: this.el.dataset.nodeId }
                }));
            }
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                this.el.classList.remove('dragging');
                dragHandle.style.cursor = 'move';

                // Send final position to server
                const nodeId = this.el.dataset.nodeId;
                const finalX = parseFloat(this.el.style.left);
                const finalY = parseFloat(this.el.style.top);

                this.pushEvent('update_node_position', {
                    node_id: nodeId,
                    x: finalX,
                    y: finalY
                });
            }
        });

        // Listen for position updates from other users
        this.handleEvent('node_position_updated', ({ node_id }) => {
            if (this.el.dataset.nodeId === node_id.toString()) {
                window.dispatchEvent(new CustomEvent('node-moved', {
                    detail: { nodeId: node_id.toString() }
                }));
            }
        });
    }
}

Hooks.RumorMapSearch = {
    mounted() {
        this._timer = null;
        this._onInput = () => {
            clearTimeout(this._timer);
            this._timer = setTimeout(() => {
                window.dispatchEvent(new CustomEvent('rumor-search', { detail: { query: this.el.value } }));
            }, 120);
        };
        this.el.addEventListener('input', this._onInput);
    },
    destroyed() {
        clearTimeout(this._timer);
        this.el.removeEventListener('input', this._onInput);
    }
};

Hooks.RumorMap = {
    mounted() {
        this.canvas = this.el;
        this.ctx = this.canvas.getContext('2d');
        this.viewport = document.getElementById('rumor-map-viewport');
        this.world = document.getElementById('rumor-map-world');

        this.connections = {}; // connId -> { fromId, toId, conn, color, size, dash, isMerged, bidirectional, partner }
        this.pairIndex = {};   // pairKey -> { primaryId, secondaryId }

        // Search: null means "no active search" (nothing dimmed). Otherwise a Set of matched ids.
        this.matchedNodeIds = null;
        this.matchedPrimaryConnIds = null;

        // Path editing: id of the connection currently showing draggable waypoint handles, or null.
        this.editingConnId = null;
        this._justDraggedHandle = false;
        this._lineMenuEl = null;

        this.applyNodeDimming = () => {
            document.querySelectorAll('#nodes-container [data-node-id]').forEach(el => {
                const dim = this.matchedNodeIds !== null && !this.matchedNodeIds.has(el.dataset.nodeId);
                el.style.opacity = dim ? '0.2' : '';
            });
        };

        this.applySearch = (rawQuery) => {
            const query = (rawQuery || '').trim().toLowerCase();

            if (!query) {
                this.matchedNodeIds = null;
                this.matchedPrimaryConnIds = null;
                this.applyNodeDimming();
                this.redraw();
                return;
            }

            const matchedNodeIds = new Set();
            const matchedPrimaryConnIds = new Set();

            // Direct node matches: title or description
            document.querySelectorAll('#nodes-container [data-node-id]').forEach(el => {
                const title = (el.dataset.title || '').toLowerCase();
                const content = (el.dataset.content || '').toLowerCase();
                if (title.includes(query) || content.includes(query)) {
                    matchedNodeIds.add(el.dataset.nodeId);
                }
            });

            // Path (connection) label matches: pull in both endpoint nodes too
            Object.values(this.connections).forEach(c => {
                const label = (c.conn.label || '').toLowerCase();
                if (label.includes(query)) {
                    const primaryId = (c.isMerged ? c.partner : c.conn.id).toString();
                    matchedPrimaryConnIds.add(primaryId);
                    matchedNodeIds.add(c.fromId.toString());
                    matchedNodeIds.add(c.toId.toString());
                }
            });

            // A path between two already-matched nodes shouldn't look dimmed either
            Object.values(this.connections).forEach(c => {
                if (c.isMerged) return;
                if (matchedNodeIds.has(c.fromId.toString()) || matchedNodeIds.has(c.toId.toString())) {
                    matchedPrimaryConnIds.add(c.conn.id.toString());
                }
            });

            this.matchedNodeIds = matchedNodeIds;
            this.matchedPrimaryConnIds = matchedPrimaryConnIds;
            this.applyNodeDimming();
            this.redraw();
        };

        window.addEventListener('rumor-search', (e) => this.applySearch(e.detail.query));

        // Keep the canvas backing store matched to the visible viewport (not the 20000px world)
        this.resizeCanvas = () => {
            const dpr = window.devicePixelRatio || 1;
            const rect = this.viewport.getBoundingClientRect();
            this.canvas.width = rect.width * dpr;
            this.canvas.height = rect.height * dpr;
            this.canvas.style.width = `${rect.width}px`;
            this.canvas.style.height = `${rect.height}px`;
            this.redraw();
        };
        // Parse pan/zoom from the world's inline transform (same local coordinate space the
        // node divs' left/top styles already use — no getBoundingClientRect/CTM math needed)
        this.getWorldTransform = () => {
            const match = this.world.style.transform.match(
                /translate3d\(([^,]+)px,\s*([^,]+)px,\s*[^)]+\)\s*scale\(([\d.]+)\)/
            );
            if (!match) return { panX: 0, panY: 0, zoom: 1 };
            return { panX: parseFloat(match[1]), panY: parseFloat(match[2]), zoom: parseFloat(match[3]) };
        };

        this.drawArrowhead = (x, y, angle, color, zoom) => {
            const size = 10 / zoom;
            const ctx = this.ctx;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-size, size * 0.5);
            ctx.lineTo(-size, -size * 0.5);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        };

        // Approximate a node's on-screen radius in local (untransformed) units, so lines
        // terminate near the node's edge rather than dead-center.
        this.nodeRadius = (el) => {
            const scaleMatch = el.style.transform && el.style.transform.match(/scale\(([\d.]+)\)/);
            const scale = scaleMatch ? parseFloat(scaleMatch[1]) : 1;
            return ((el.offsetWidth || 0) / 2) * scale;
        };

        // Endpoints (pulled back to each node's edge) plus any user-placed waypoints in between,
        // in order: [start, ...waypoints, end]. Empty waypoints = today's single auto-curve.
        this.computeConnectionPoints = (c) => {
            const fromEl = document.getElementById(`node-${c.fromId}`);
            const toEl = document.getElementById(`node-${c.toId}`);
            if (!fromEl || !toEl) return null;

            const x1 = parseFloat(fromEl.style.left) || 0;
            const y1 = parseFloat(fromEl.style.top) || 0;
            const x2 = parseFloat(toEl.style.left) || 0;
            const y2 = parseFloat(toEl.style.top) || 0;

            const waypoints = (c.conn.waypoints || []);
            const firstTarget = waypoints.length ? waypoints[0] : { x: x2, y: y2 };
            const lastTarget = waypoints.length ? waypoints[waypoints.length - 1] : { x: x1, y: y1 };

            const d1x = firstTarget.x - x1, d1y = firstTarget.y - y1;
            const d1 = Math.hypot(d1x, d1y) || 1;
            const sx = x1 + (d1x / d1) * this.nodeRadius(fromEl);
            const sy = y1 + (d1y / d1) * this.nodeRadius(fromEl);

            const d2x = x2 - lastTarget.x, d2y = y2 - lastTarget.y;
            const d2 = Math.hypot(d2x, d2y) || 1;
            const ex = x2 - (d2x / d2) * this.nodeRadius(toEl);
            const ey = y2 - (d2y / d2) * this.nodeRadius(toEl);

            return [{ x: sx, y: sy }, ...waypoints, { x: ex, y: ey }];
        };

        // Shared by drawConnection (rendering) and hitTestHandle (ghost-point hit-testing) so
        // the clickable ghost points are always exactly where they're drawn.
        this.computeSegGeoms = (points, zoom) => {
            const segGeoms = [];
            if (points.length === 2) {
                // No waypoints: gentle perpendicular bend, mirroring the old 'fluid' curve style
                const p1 = points[0], p2 = points[1];
                const dx = p2.x - p1.x, dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy) || 1;
                const nx = -dy / dist, ny = dx / dist;
                // Cap is in local units but should read as a constant SCREEN px amount regardless
                // of zoom (matching lineWidth/arrowhead sizing below) — otherwise, at low zoom,
                // a fixed local-unit cap shrinks to near-invisible curvature on long segments.
                const bend = Math.min(dist * 0.09, 30 / zoom);
                const c1x = p1.x + dx / 3 + nx * bend, c1y = p1.y + dy / 3 + ny * bend;
                const c2x = p1.x + dx * 2 / 3 + nx * bend, c2y = p1.y + dy * 2 / 3 + ny * bend;
                segGeoms.push({ sx: p1.x, sy: p1.y, c1x, c1y, c2x, c2y, ex: p2.x, ey: p2.y });
            } else {
                // One or more waypoints: CENTRIPETAL Catmull-Rom tangents (alpha=0.5), derived
                // from each point's neighbors on both sides. Plain/uniform Catmull-Rom (equal
                // weight per segment regardless of length) produces loops and overshoot when
                // consecutive segments have very different lengths or a sharp direction change
                // — centripetal parameterization (weighting by distance^0.5) is the standard fix,
                // and stays well-behaved for any point layout.
                const alpha = 0.5;
                const knotDist = (a, b) => Math.pow(Math.hypot(b.x - a.x, b.y - a.y), alpha) || 1e-6;

                for (let i = 0; i < points.length - 1; i++) {
                    const p1 = points[i], p2 = points[i + 1];
                    // Reflect a virtual neighbor at the boundaries instead of clamping/duplicating
                    // a real point, which is what let the tangent formula misbehave at the ends.
                    const p0 = points[i - 1] || { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y };
                    const p3 = points[i + 2] || { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };

                    const t0 = 0;
                    const t1 = t0 + knotDist(p0, p1);
                    const t2 = t1 + knotDist(p1, p2);
                    const t3 = t2 + knotDist(p2, p3);

                    const m1x = (t2 - t1) * ((p1.x - p0.x) / (t1 - t0) - (p2.x - p0.x) / (t2 - t0) + (p2.x - p1.x) / (t2 - t1));
                    const m1y = (t2 - t1) * ((p1.y - p0.y) / (t1 - t0) - (p2.y - p0.y) / (t2 - t0) + (p2.y - p1.y) / (t2 - t1));
                    const m2x = (t2 - t1) * ((p2.x - p1.x) / (t2 - t1) - (p3.x - p1.x) / (t3 - t1) + (p3.x - p2.x) / (t3 - t2));
                    const m2y = (t2 - t1) * ((p2.y - p1.y) / (t2 - t1) - (p3.y - p1.y) / (t3 - t1) + (p3.y - p2.y) / (t3 - t2));

                    const c1x = p1.x + m1x / 3, c1y = p1.y + m1y / 3;
                    const c2x = p2.x - m2x / 3, c2y = p2.y - m2y / 3;

                    segGeoms.push({ sx: p1.x, sy: p1.y, c1x, c1y, c2x, c2y, ex: p2.x, ey: p2.y });
                }
            }
            return segGeoms;
        };

        this.drawConnection = (c, zoom) => {
            const points = this.computeConnectionPoints(c);
            if (!points) return;

            const segGeoms = this.computeSegGeoms(points, zoom);
            // Cache local-space curve geometry for hover/click hit-testing
            c._segGeoms = segGeoms;

            const isDimmed = this.matchedPrimaryConnIds !== null &&
                !this.matchedPrimaryConnIds.has(c.conn.id.toString());

            const ctx = this.ctx;
            ctx.save();
            ctx.globalAlpha = isDimmed ? 0.15 : 1;
            ctx.beginPath();
            segGeoms.forEach((g, i) => {
                if (i === 0) ctx.moveTo(g.sx, g.sy);
                ctx.bezierCurveTo(g.c1x, g.c1y, g.c2x, g.c2y, g.ex, g.ey);
            });
            ctx.strokeStyle = c.color;
            ctx.lineWidth = (c.size || 2) / zoom;
            if (c.dash === 'dashed') {
                ctx.setLineDash([10 / zoom, 6 / zoom]);
            } else if (c.dash === 'dotted') {
                ctx.setLineDash([2 / zoom, 5 / zoom]);
            } else {
                ctx.setLineDash([]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            const last = segGeoms[segGeoms.length - 1];
            this.drawArrowhead(last.ex, last.ey, Math.atan2(last.ey - last.c2y, last.ex - last.c2x), c.color, zoom);
            if (c.bidirectional) {
                const first = segGeoms[0];
                this.drawArrowhead(first.sx, first.sy, Math.atan2(first.sy - first.c1y, first.sx - first.c1x), c.color, zoom);
            }

            if (this.editingConnId !== null && c.conn.id.toString() === this.editingConnId.toString()) {
                this.drawEditHandles(points, segGeoms, zoom);
            }

            ctx.restore();
        };

        // Midpoint (t=0.5) of the actual rendered cubic bezier segment — NOT the midpoint of
        // the straight line between its endpoints, which sits visibly off the curve once
        // there's any bend at all. Used for both drawing and hit-testing the ghost/insert
        // points, so what you see is exactly what you can click.
        this.bezierMidpoint = (g) => ({
            x: 0.125 * g.sx + 0.375 * g.c1x + 0.375 * g.c2x + 0.125 * g.ex,
            y: 0.125 * g.sy + 0.375 * g.c1y + 0.375 * g.c2y + 0.125 * g.ey
        });

        // Real waypoints render as solid circles; segment midpoints render as faint "ghost"
        // circles you can drag to insert a new point there.
        this.drawEditHandles = (points, segGeoms, zoom) => {
            const ctx = this.ctx;
            const r = 6 / zoom;
            const ghostR = 4 / zoom;

            segGeoms.forEach((g) => {
                const { x: mx, y: my } = this.bezierMidpoint(g);
                ctx.beginPath();
                ctx.arc(mx, my, ghostR, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
                ctx.fill();
            });

            for (let i = 1; i < points.length - 1; i++) {
                ctx.beginPath();
                ctx.arc(points[i].x, points[i].y, r, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 1 / zoom;
                ctx.fill();
                ctx.stroke();
            }
        };

        this.redraw = () => {
            // Node opacity is set imperatively via JS, but LiveView owns the node divs'
            // style attribute and can silently clobber it on any DOM patch (e.g. every
            // pan/zoom round-trip) — so re-apply it every time we redraw, not just on search.
            this.applyNodeDimming();

            const dpr = window.devicePixelRatio || 1;
            const { panX, panY, zoom } = this.getWorldTransform();
            const ctx = this.ctx;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);

            Object.values(this.connections).forEach(c => {
                if (c.isMerged) return; // rendered as part of its partner (the primary)
                this.drawConnection(c, zoom);
            });
        };

        // --- Hover tooltip (same virtual-reference-element pattern as BBSQuotePopover) ---
        this.lineTippy = window.tippy
            ? window.tippy(document.createElement('div'), { trigger: 'manual', placement: 'top', offset: [0, 12], allowHTML: false })
            : null;
        this._hoveredConnId = null;

        const sampleBezier = (g, n = 20) => {
            const pts = [];
            for (let i = 0; i <= n; i++) {
                const t = i / n, mt = 1 - t;
                pts.push([
                    mt * mt * mt * g.sx + 3 * mt * mt * t * g.c1x + 3 * mt * t * t * g.c2x + t * t * t * g.ex,
                    mt * mt * mt * g.sy + 3 * mt * mt * t * g.c1y + 3 * mt * t * t * g.c2y + t * t * t * g.ey
                ]);
            }
            return pts;
        };

        const distToSegment = (px, py, x1, y1, x2, y2) => {
            const dx = x2 - x1, dy = y2 - y1;
            const lenSq = dx * dx + dy * dy;
            let t = lenSq ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
            t = Math.max(0, Math.min(1, t));
            return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };

        const findHoveredConnection = (localX, localY, threshold) => {
            for (const c of Object.values(this.connections)) {
                if (c.isMerged || !c._segGeoms) continue;
                for (const g of c._segGeoms) {
                    const pts = sampleBezier(g);
                    for (let i = 0; i < pts.length - 1; i++) {
                        if (distToSegment(localX, localY, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= threshold) {
                            return c;
                        }
                    }
                }
            }
            return null;
        };
        this._findHoveredConnection = findHoveredConnection;

        this.viewport.addEventListener('mousemove', (e) => {
            if (!this.lineTippy) return;
            const rect = this.viewport.getBoundingClientRect();
            const { panX, panY, zoom } = this.getWorldTransform();
            const localX = (e.clientX - rect.left - panX) / zoom;
            const localY = (e.clientY - rect.top - panY) / zoom;

            const hit = findHoveredConnection(localX, localY, 8 / zoom);

            if (hit) {
                const fromEl = document.getElementById(`node-${hit.fromId}`);
                const toEl = document.getElementById(`node-${hit.toId}`);
                const fromTitle = (fromEl && fromEl.dataset.title) || '?';
                const toTitle = (toEl && toEl.dataset.title) || '?';
                const label = hit.conn.label && hit.conn.label.trim() !== '' ? hit.conn.label : null;
                const text = label ? `${label} (${fromTitle} → ${toTitle})` : `${fromTitle} → ${toTitle}`;

                this.lineTippy.setProps({
                    getReferenceClientRect: () => new DOMRect(e.clientX, e.clientY, 0, 0)
                });
                this.lineTippy.setContent(text);
                this.lineTippy.show();
                this._hoveredConnId = hit.conn.id;
            } else if (this._hoveredConnId !== null) {
                this.lineTippy.hide();
                this._hoveredConnId = null;
            }
        });

        this.viewport.addEventListener('mouseleave', () => {
            if (this.lineTippy) this.lineTippy.hide();
            this._hoveredConnId = null;
        });

        // --- Line click menu (Edit path / Delete) ---
        this.hideLineMenu = () => {
            if (this._lineMenuEl) {
                this._lineMenuEl.remove();
                this._lineMenuEl = null;
            }
        };

        this.showLineMenu = (hit, clientX, clientY) => {
            this.hideLineMenu();

            const menu = document.createElement('div');
            menu.style.cssText = 'position: fixed; z-index: 50; background: #1a1a1a; ' +
                `border: 1px solid #444; border-radius: 6px; padding: 4px; display: flex; ` +
                `flex-direction: column; box-shadow: 0 4px 12px rgba(0,0,0,0.5); ` +
                `left: ${clientX}px; top: ${clientY}px;`;

            const makeButton = (label, onClick) => {
                const btn = document.createElement('button');
                btn.textContent = label;
                btn.style.cssText = 'padding: 6px 12px; text-align: left; background: none; ' +
                    'border: none; color: #ddd; cursor: pointer; white-space: nowrap; font-size: 13px;';
                btn.addEventListener('mouseenter', () => { btn.style.background = '#333'; });
                btn.addEventListener('mouseleave', () => { btn.style.background = 'none'; });
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.hideLineMenu();
                    onClick();
                });
                return btn;
            };

            menu.appendChild(makeButton('Edit path', () => {
                this.editingConnId = hit.conn.id;
                this.redraw();
            }));

            document.body.appendChild(menu);
            this._lineMenuEl = menu;

            // Close on the next click anywhere else (menu buttons stop propagation themselves)
            setTimeout(() => {
                document.addEventListener('click', () => this.hideLineMenu(), { once: true });
            }, 0);
        };

        // --- Waypoint hit-testing + drag (used only while editingConnId is set) ---
        this.hitTestHandle = (localX, localY, zoom) => {
            const c = this.connections[this.editingConnId];
            if (!c) return null;
            const points = this.computeConnectionPoints(c);
            if (!points) return null;
            const segGeoms = this.computeSegGeoms(points, zoom);

            const hitR = 12 / zoom;

            for (let i = 1; i < points.length - 1; i++) {
                if (Math.hypot(localX - points[i].x, localY - points[i].y) <= hitR) {
                    return { kind: 'move', index: i - 1 };
                }
            }
            for (let i = 0; i < segGeoms.length; i++) {
                const { x: mx, y: my } = this.bezierMidpoint(segGeoms[i]);
                if (Math.hypot(localX - mx, localY - my) <= hitR) {
                    return { kind: 'insert', insertAt: i };
                }
            }
            return null;
        };

        this.localCoordsFromEvent = (e) => {
            const rect = this.viewport.getBoundingClientRect();
            const { panX, panY, zoom } = this.getWorldTransform();
            return { x: (e.clientX - rect.left - panX) / zoom, y: (e.clientY - rect.top - panY) / zoom, zoom };
        };

        this.startHandleDrag = (handleHit, e) => {
            const c = this.connections[this.editingConnId];
            if (!c) return;
            if (!c.conn.waypoints) c.conn.waypoints = [];

            let index;
            if (handleHit.kind === 'insert') {
                const { x, y } = this.localCoordsFromEvent(e);
                c.conn.waypoints.splice(handleHit.insertAt, 0, { x, y });
                index = handleHit.insertAt;
            } else {
                index = handleHit.index;
            }

            const onMove = (moveEvent) => {
                const { x, y } = this.localCoordsFromEvent(moveEvent);
                c.conn.waypoints[index] = { x, y };
                this.redraw();
            };
            const onUp = () => {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
                this._justDraggedHandle = true;
            };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        };

        this.commitPathEdit = () => {
            const c = this.connections[this.editingConnId];
            if (c) {
                this.pushEvent('update_connection_path', {
                    connection_id: this.editingConnId.toString(),
                    waypoints: c.conn.waypoints || []
                });
            }
            this.editingConnId = null;
            this.redraw();
        };

        // Right-click a waypoint handle to remove it
        this.viewport.addEventListener('contextmenu', (e) => {
            if (this.editingConnId === null) return;
            const { x, y, zoom } = this.localCoordsFromEvent(e);
            const hit = this.hitTestHandle(x, y, zoom);
            if (hit && hit.kind === 'move') {
                e.preventDefault();
                const c = this.connections[this.editingConnId];
                c.conn.waypoints.splice(hit.index, 1);
                this.redraw();
            }
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.editingConnId !== null) {
                this.commitPathEdit();
            }
        });

        // Entry point RumorMapViewport calls before doing its own mousedown/click handling,
        // so line-menu clicks and waypoint drags don't also trigger panning/deselect/node-create.
        this.claimPointer = (type, e) => {
            if (type === 'mousedown' && this.editingConnId !== null) {
                const { x, y, zoom } = this.localCoordsFromEvent(e);
                const handleHit = this.hitTestHandle(x, y, zoom);
                if (handleHit) {
                    this.startHandleDrag(handleHit, e);
                    return true;
                }
                return false;
            }

            if (type === 'click') {
                if (this._justDraggedHandle) {
                    this._justDraggedHandle = false;
                    return true;
                }
                if (this.editingConnId !== null) {
                    this.commitPathEdit();
                    return true;
                }
                const { x, y, zoom } = this.localCoordsFromEvent(e);
                const hit = findHoveredConnection(x, y, 8 / zoom);
                if (hit) {
                    this.showLineMenu(hit, e.clientX, e.clientY);
                    return true;
                }
            }

            return false;
        };
        this.canvas.__rumorClaimPointer = this.claimPointer;

        this._resizeObserver = new ResizeObserver(() => this.resizeCanvas());
        this._resizeObserver.observe(this.viewport);
        this.resizeCanvas();

        // Listen for node movement to update lines
        window.addEventListener('node-moved', () => this.redraw());

        // Listen for viewport transformations (pan/zoom) to update all lines
        window.addEventListener('viewport-transformed', () => this.redraw());

        // Draw a new connection (handles bidirectional merging automatically)
        this.handleEvent('draw_connection', (conn) => {
            this.drawConnectionFromData(conn);
        });

        // Update a connection's data in place. This must NOT go through removeConnection —
        // that function's job is handling actual deletion of a connection (including promoting
        // a merged partner to standalone when its primary is deleted), and reusing it here for
        // a plain data refresh meant every single edit to the primary half of a merged
        // bidirectional pair was mistaken for "the primary got deleted," silently promoting the
        // secondary (with whatever stale data it had cached) and swapping which connection id
        // is actually the one that renders/edits. That's what caused edits to alternate between
        // two different connection ids' waypoint histories instead of ever landing consistently.
        this.handleEvent('update_connection', (conn) => {
            if (this.editingConnId !== null && conn.id.toString() === this.editingConnId.toString()) {
                // A delayed echo for the connection we're actively editing — we're about to
                // push our own authoritative version on commit, so this has nothing to add.
                return;
            }
            const entry = this.connections[conn.id];
            if (entry) {
                entry.conn = conn;
                entry.color = this.getConnColor(conn);
                const lineStyle = conn.line_style || {};
                entry.size = lineStyle.size || 2;
                entry.dash = lineStyle.dash;
                this.redraw();
            } else {
                // Not one we know about yet — draw it fresh (handles merge-on-arrival normally).
                this.drawConnectionFromData(conn);
            }
        });

        // Remove a connection (handles merged pair cleanup)
        this.handleEvent('remove_connection', ({ connection_id }) => {
            this.removeConnection(connection_id);
        });

        // Remove all connections to/from a deleted node (skip promotion — node is going away)
        this.handleEvent('remove_deleted_node_connections', ({ node_id }) => {
            const nodeIdStr = node_id.toString();
            const toRemove = Object.keys(this.connections).filter(connId => {
                const c = this.connections[connId];
                return c.fromId.toString() === nodeIdStr || c.toId.toString() === nodeIdStr;
            });
            toRemove.forEach(connId => {
                if (this.connections[connId]) this.removeConnection(connId, true);
            });
        });

        // Remove a node from DOM
        this.handleEvent('remove_node_element', ({ node_id }) => {
            const nodeEl = document.getElementById(`node-${node_id}`);
            if (nodeEl) nodeEl.remove();
        });

        // Layer persistence: restore saved visibility on mount
        const savedHidden = localStorage.getItem('rumor_hidden_layers');
        if (savedHidden) {
            try {
                const hiddenIds = JSON.parse(savedHidden);
                if (Array.isArray(hiddenIds) && hiddenIds.length > 0) {
                    this.pushEvent('restore_layer_visibility', { hidden_ids: hiddenIds });
                }
            } catch (_e) {
                // Ignore malformed localStorage data
            }
        }

        // Persist layer visibility changes to localStorage
        this.handleEvent('layer_visibility_saved', ({ hidden_ids }) => {
            localStorage.setItem('rumor_hidden_layers', JSON.stringify(hidden_ids));
        });
    },

    getPairKey(a, b) {
        const na = Number(a), nb = Number(b);
        return [Math.min(na, nb), Math.max(na, nb)].join('-');
    },

    getConnColor(conn) {
        return (conn.line_style && conn.line_style.color) || this.getColorForCategory(conn.category);
    },

    // Draw a connection, merging into a bidirectional line when a same-colour reverse exists.
    drawConnectionFromData(conn) {
        const pairKey = this.getPairKey(conn.from_id, conn.to_id);
        const existing = this.pairIndex[pairKey];

        // Check for a merge opportunity: existing primary with no secondary and matching colour
        if (existing && !existing.secondaryId) {
            const primaryEntry = this.connections[existing.primaryId];
            if (primaryEntry && !primaryEntry.isMerged &&
                primaryEntry.color === this.getConnColor(conn)) {
                // Upgrade the primary line to bidirectional and register as merged secondary
                primaryEntry.bidirectional = true;
                primaryEntry.partner = conn.id;
                this.connections[conn.id] = {
                    fromId: conn.from_id,
                    toId: conn.to_id,
                    conn: conn,
                    isMerged: true,
                    partner: existing.primaryId
                };
                this.pairIndex[pairKey].secondaryId = conn.id;
                this.redraw();
                return;
            }
        }

        const startEl = document.getElementById(`node-${conn.from_id}`);
        const endEl = document.getElementById(`node-${conn.to_id}`);
        if (!startEl || !endEl) {
            console.error('Could not find nodes for connection', conn);
            return;
        }

        const lineStyle = conn.line_style || {};
        this.connections[conn.id] = {
            fromId: conn.from_id,
            toId: conn.to_id,
            conn: conn,
            color: this.getConnColor(conn),
            size: lineStyle.size || 2,
            dash: lineStyle.dash,
            isMerged: false,
            bidirectional: false,
            partner: null
        };
        this.pairIndex[pairKey] = { primaryId: conn.id, secondaryId: null };
        this.redraw();
    },

    // Remove a connection, correctly handling merged bidirectional pairs.
    // skipPromotion: when true (e.g. node deletion), both sides of a merge are dropped
    // without trying to redraw the surviving connection.
    removeConnection(connId, skipPromotion = false) {
        const entry = this.connections[connId];
        if (!entry) return;

        const pairKey = this.getPairKey(entry.fromId, entry.toId);

        if (entry.isMerged) {
            // Removing the secondary — revert the primary to a single-direction arrow
            const primary = this.connections[entry.partner];
            if (primary) {
                primary.bidirectional = false;
                primary.partner = null;
            }
            if (this.pairIndex[pairKey]) this.pairIndex[pairKey].secondaryId = null;
            delete this.connections[connId];
            this.redraw();
            return;
        }

        if (entry.partner) {
            if (skipPromotion) {
                // Node deletion path: just remove both entries cleanly
                delete this.connections[entry.partner];
                delete this.connections[connId];
                delete this.pairIndex[pairKey];
                this.redraw();
            } else {
                // Normal removal of primary: promote the secondary to a standalone line
                const secondaryConn = this.connections[entry.partner].conn;
                delete this.connections[entry.partner];
                delete this.connections[connId];
                delete this.pairIndex[pairKey];
                this.drawConnectionFromData(secondaryConn);
            }
            return;
        }

        // Normal standalone removal
        delete this.connections[connId];
        delete this.pairIndex[pairKey];
        this.redraw();
    },

    getColorForCategory(category) {
        const colors = {
            'red': '#ef4444',
            'blue': '#3b82f6',
            'green': '#43e106',
            'white': '#ceb900',
            'black': '#ffe6ff',
            'redacted': '#a855f7',
            'secret': '#a855f7'
        };
        return colors[category] || '#9ca3af';
    },

    destroyed() {
        if (this._resizeObserver) this._resizeObserver.disconnect();
        if (this.lineTippy) this.lineTippy.destroy();
        if (this.hideLineMenu) this.hideLineMenu();
        this.connections = {};
        this.pairIndex = {};
    }
}

function getMousePosition(canvas, e) {
    var rect = canvas.getBoundingClientRect();
    return {
        //x: Math.round(((e.clientX - rect.left) / (rect.right - rect.left) * 20000 / 100) - 100),
        //y: Math.round(((e.clientY - rect.top) / (rect.bottom - rect.top) * 20000 / 100) - 100),
        x: Math.round((e.clientX - rect.left) / (rect.right - rect.left) * 100),
        y: Math.round((e.clientY - rect.top) / (rect.bottom - rect.top) * 100),
        context: rect
    }
}

function randomCloseColor(inputColor, variance = 10) {
    // Parse the input color to RGB
    let r, g, b;

    if (inputColor.startsWith('#')) {
        // Handle hex colors
        const hex = inputColor.replace('#', '');
        r = parseInt(hex.substr(0, 2), 16);
        g = parseInt(hex.substr(2, 2), 16);
        b = parseInt(hex.substr(4, 2), 16);
    } else if (inputColor.startsWith('rgb')) {
        // Handle rgb/rgba colors
        const matches = inputColor.match(/\d+/g);
        r = parseInt(matches[0]);
        g = parseInt(matches[1]);
        b = parseInt(matches[2]);
    } else {
        throw new Error('Invalid color format. Use hex (#RRGGBB) or rgb(r, g, b)');
    }

    // Helper to get a random offset within variance
    const randomOffset = () => Math.random() * variance * 2 - variance;

    // Apply random offsets and clamp to 0-255
    const clamp = (val) => Math.max(0, Math.min(255, Math.round(val)));

    const newR = clamp(r + randomOffset());
    const newG = clamp(g + randomOffset());
    const newB = clamp(b + randomOffset());

    // Convert back to hex
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(newR)}${toHex(newG)}${toHex(newB)}`;
}

Hooks.RumorDetailPanel = {
    mounted() {
        // Prevent wheel events from bubbling up to viewport zoom handler
        this.el.addEventListener('wheel', (e) => {
            e.stopPropagation();
        }, { passive: true });
    }
};

Hooks.RumorNodeCopyLink = {
    mounted() {
        this.handleClick = async (e) => {
            e.preventDefault();
            const nodeId = this.el.dataset.nodeId;
            if (!nodeId) return;
            const url = `${window.location.origin}/rumor?node=${nodeId}`;
            try {
                await navigator.clipboard.writeText(url);
                const original = this.el.innerHTML;
                this.el.textContent = "Copied!";
                setTimeout(() => { this.el.innerHTML = original; }, 1500);
            } catch (err) {
                console.error("Failed to copy node link:", err);
            }
        };
        this.el.addEventListener("click", this.handleClick);
    },
    destroyed() {
        if (this.handleClick) this.el.removeEventListener("click", this.handleClick);
    }
};

Hooks.RumorHistoryPanel = {
    mounted() {
        // Prevent wheel events from bubbling up to viewport zoom handler
        this.el.addEventListener('wheel', (e) => {
            e.stopPropagation();
        }, { passive: true });
    }
};

Hooks.EditNodeModal = {
    mounted() {
        // Prevent wheel events from bubbling up to viewport zoom handler
        this.el.addEventListener('wheel', (e) => {
            e.stopPropagation();
        }, { passive: true });
    }
};

Hooks.CreateConnectionButton = {
    mounted() {
        this.el.addEventListener('click', (e) => {
            // Get the selected to_node_id from the dropdown
            const toNodeSelect = document.getElementById('connection-to-node-id');
            if (toNodeSelect) {
                const toNodeId = toNodeSelect.value;
                const fromNodeId = this.el.getAttribute('phx-value-from-node-id');

                // Push event with both node IDs
                this.pushEvent('create_connection_from_modal', {
                    'from-node-id': fromNodeId,
                    'to-node-id': toNodeId
                });
            }

            // Prevent default phx-click from firing
            e.stopPropagation();
        });
    }
};

Hooks.CopyPlaintext = {
    mounted() {
        this.handleEvent("copy_to_clipboard", ({ text }) => {
            navigator.clipboard.writeText(text).then(() => {
                // Brief flash on the button
                const btn = this.el;
                const original = btn.textContent;
                btn.textContent = "Copied!";
                setTimeout(() => { btn.textContent = original; }, 1500);
            });
        });
    }
};

Hooks.BBSScrollManager = {
    mounted() {
        this.handleEvent("bbs-scroll-to-bottom", ({ post_id }) => {
            // Scroll to the post element or the last element in the container
            const el = document.getElementById("post-" + post_id) || this.el.lastElementChild;
            if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        });
    }
};

Hooks.BBSReplyForm = {
    mounted() {
        this.handleEvent("bbs-insert-quote", ({ post_id, author, thread_id, board, excerpt, same_thread }) => {
            const textarea = this.el.querySelector("textarea[name*='content']");
            if (!textarea) return;

            // Sanitize author before inserting into quote tag — remove quote marks, brackets, and newlines
            // to prevent tag injection and parsing errors
            const safeAuthor = author.replace(/["[\]\n]/g, "");
            const quoteTag = `[quote id=${post_id} author="${safeAuthor}" thread_id=${thread_id} board="${board}"]\n${excerpt}\n[/quote]\n\n`;

            // Insert at cursor if possible, else append
            const start = textarea.selectionStart;
            const before = textarea.value.substring(0, start);
            const after = textarea.value.substring(textarea.selectionEnd);
            textarea.value = before + quoteTag + after;
            textarea.selectionStart = textarea.selectionEnd = start + quoteTag.length;
            textarea.focus();

            // Scroll form into view
            this.el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });

        this.handleEvent("bbs-reply-form-clear", () => {
            const textarea = this.el.querySelector("textarea[name*='content']");
            if (textarea) {
                textarea.value = "";
            }
        });
    }
};

Hooks.BBSQuotePopover = {
    mounted() {
        this.initPopovers();
    },

    updated() {
        this.initPopovers();
    },

    initPopovers() {
        if (!window.tippy) return;

        this.el.querySelectorAll("[data-bbs-popover]").forEach(el => {
            if (el._tippy) {
                el._tippy.destroy();
            }

            const author = el.dataset.quoteAuthor || "Unknown";
            const excerpt = el.dataset.quoteExcerpt || "";
            const url = el.dataset.quoteUrl || "#";

            // Build content with DOM APIs — never use innerHTML or template strings
            // for user-controlled values to prevent XSS
            const wrap = document.createElement("div");
            wrap.className = "bbs-popover";

            const strong = document.createElement("strong");
            strong.textContent = author;  // textContent = safe, no HTML injection

            const p = document.createElement("p");
            p.textContent = excerpt;  // textContent = safe

            const a = document.createElement("a");
            a.textContent = "↗ go to post";
            // Validate URL before assigning — must start with /bbs/
            if (/^\/bbs\//.test(url)) {
                a.href = url;
            }

            wrap.append(strong, p, a);

            window.tippy(el, {
                content: wrap,
                allowHTML: true,  // Safe here because content is a real DOM node
                interactive: true,
                theme: "bbs",
                trigger: "click",
                placement: "top"
            });
        });
    }
};

Hooks.LibraryCopyEntryLink = {
    mounted() {
        this.handleClick = async (e) => {
            e.preventDefault();
            const anchor = this.el.dataset.anchor;
            if (!anchor) return;
            const url = window.location.href.split('#')[0] + '#' + anchor;
            try {
                await navigator.clipboard.writeText(url);
                this.el.textContent = "copied!";
                clearTimeout(this.resetTimer);
                this.resetTimer = setTimeout(() => { this.el.textContent = "¶ copy link"; }, 1500);
            } catch (err) {
                console.error("Failed to copy entry link:", err);
            }
        };
        this.el.addEventListener("click", this.handleClick);
    },
    destroyed() {
        clearTimeout(this.resetTimer);
        if (this.handleClick) this.el.removeEventListener("click", this.handleClick);
    }
};

Hooks.BBSCopyLink = {
    mounted() {
        this.handleClick = async (e) => {
            e.preventDefault();
            const postId = this.el.closest('[id^=post-]')?.id;
            if (postId) {
                const url = window.location.href.split('#')[0] + '#' + postId;
                try {
                    await navigator.clipboard.writeText(url);
                    // Optional: show brief success feedback
                    const originalText = this.el.textContent;
                    this.el.textContent = "Copied!";
                    setTimeout(() => {
                        this.el.textContent = originalText;
                    }, 1500);
                } catch (err) {
                    console.error("Failed to copy link:", err);
                }
            }
        };
        this.el.addEventListener("click", this.handleClick);
    },

    destroyed() {
        if (this.handleClick) {
            this.el.removeEventListener("click", this.handleClick);
        }
    }
};

Hooks.BBSCopyQuote = {
    mounted() {
        this.handleClick = (e) => {
            e.preventDefault();
            this.pushEvent("copy_quote", { post_id: this.el.dataset.postId });
        };
        this.el.addEventListener("click", this.handleClick);

        this.handleEvent("bbs-copy-quote", async ({ text }) => {
            try {
                await navigator.clipboard.writeText(text);
                const originalText = this.el.textContent;
                this.el.textContent = "✓";
                setTimeout(() => { this.el.textContent = originalText; }, 1500);
            } catch (err) {
                console.error("Failed to copy quote:", err);
            }
        });
    },

    destroyed() {
        if (this.handleClick) {
            this.el.removeEventListener("click", this.handleClick);
        }
    }
};

Hooks.ComposerKeepalive = {
    mounted() {
        this._active = false;
        this._onActivity = () => { this._active = true; };
        document.addEventListener("scroll", this._onActivity, { passive: true, capture: true });
        document.addEventListener("mousemove", this._onActivity, { passive: true });
        document.addEventListener("keydown", this._onActivity, { passive: true });
        this._interval = setInterval(() => {
            if (this._active) {
                this._active = false;
                this.pushEvent("keepalive", {});
            }
        }, 60_000);
    },
    destroyed() {
        clearInterval(this._interval);
        document.removeEventListener("scroll", this._onActivity, { capture: true });
        document.removeEventListener("mousemove", this._onActivity);
        document.removeEventListener("keydown", this._onActivity);
    }
};

Hooks.NPCQuickSwitch = {
    mounted() {
        this._pins = this._loadPins();
        this._isOpen = false;
        this._focusedIdx = -1;
        this._filteredItems = [];

        this._modal = document.createElement('div');
        this._modal.className = 'npc-qs-overlay';
        this._modal.style.display = 'none';
        this._modal.innerHTML = `
      <div class="npc-qs-modal">
        <div class="npc-qs-header">
          <span class="npc-qs-title">Quick-switch NPC</span>
          <button class="npc-qs-close" type="button" aria-label="Close">✕</button>
        </div>
        <input class="npc-qs-search" type="text" placeholder="Search…" autocomplete="off" spellcheck="false" />
        <div class="npc-qs-list"></div>
        <div class="npc-qs-footer">
          <button class="npc-qs-reset-btn" type="button">↺ Reset to Dragon basis</button>
        </div>
      </div>
    `;
        document.body.appendChild(this._modal);

        this._modal.querySelector('.npc-qs-reset-btn').addEventListener('click', () => {
            this.pushEvent('reset_to_dragon_basis', {});
            this._close();
        });

        this.el.addEventListener('click', () => this._open());

        this._modal.addEventListener('click', (e) => {
            if (e.target === this._modal) this._close();
        });

        this._modal.querySelector('.npc-qs-close').addEventListener('click', () => this._close());

        this._searchEl = this._modal.querySelector('.npc-qs-search');
        this._searchEl.addEventListener('input', () => {
            this._focusedIdx = -1;
            this._render();
        });

        this._handleKeydown = (e) => {
            if (!this._isOpen) return;
            if (e.key === 'Escape') { e.preventDefault(); this._close(); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); this._moveFocus(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); this._moveFocus(-1); }
            else if (e.key === 'Enter') { e.preventDefault(); this._selectFocused(); }
        };
        document.addEventListener('keydown', this._handleKeydown);
    },

    updated() {
        if (this._isOpen) this._render();
    },

    destroyed() {
        this._modal.remove();
        document.removeEventListener('keydown', this._handleKeydown);
    },

    _loadPins() {
        try { return JSON.parse(localStorage.getItem('npc-pins') || '[]'); }
        catch { return []; }
    },

    _savePins() {
        localStorage.setItem('npc-pins', JSON.stringify(this._pins));
    },

    _getPresets() {
        try { return JSON.parse(this.el.dataset.presets || '[]'); }
        catch { return []; }
    },

    _open() {
        this._isOpen = true;
        this._focusedIdx = -1;
        this._modal.style.display = 'flex';
        this._render();
        requestAnimationFrame(() => this._searchEl.focus());
    },

    _close() {
        this._isOpen = false;
        this._modal.style.display = 'none';
        this._searchEl.value = '';
    },

    _render() {
        const query = this._searchEl.value.toLowerCase().trim();
        const presets = this._getPresets();
        const existingIds = new Set(presets.map(p => p.id));
        this._pins = this._pins.filter(id => existingIds.has(id));
        const pinSet = new Set(this._pins);

        const filtered = presets.filter(p => {
            if (!query) return true;
            return (p.name || '').toLowerCase().includes(query) ||
                (p.narrative_author_name || '').toLowerCase().includes(query);
        });

        const alpha = (a, b) => (a.name || '').localeCompare(b.name || '');
        const pinned = filtered.filter(p => pinSet.has(p.id)).sort(alpha);
        const rest = filtered.filter(p => !pinSet.has(p.id)).sort(alpha);
        this._filteredItems = [...pinned, ...rest];
        this._focusedIdx = Math.min(this._focusedIdx, this._filteredItems.length - 1);

        const listEl = this._modal.querySelector('.npc-qs-list');
        listEl.innerHTML = '';

        if (this._filteredItems.length === 0) {
            listEl.innerHTML = '<div class="npc-qs-empty">No NPCs found</div>';
            return;
        }

        const colorMap = { red: '#ef4444', green: '#22c55e', blue: '#3b82f6', white: '#e2e8f0', black: '#9ca3af', redacted: '#7c3aed' };
        let shownSep = false;

        this._filteredItems.forEach((preset, idx) => {
            const isPinned = pinSet.has(preset.id);

            if (!isPinned && !shownSep && pinned.length > 0) {
                shownSep = true;
                const sep = document.createElement('div');
                sep.className = 'npc-qs-separator';
                listEl.appendChild(sep);
            }

            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'npc-qs-item' +
                (isPinned ? ' npc-qs-item--pinned' : '') +
                (idx === this._focusedIdx ? ' npc-qs-item--focused' : '');
            item.dataset.idx = idx;

            const dotColor = colorMap[preset.color_category] || '#7c3aed';
            const authorName = preset.narrative_author_name || preset.name || '';
            const presetName = preset.name || '';
            const showSubname = authorName !== presetName && presetName;

            const avatarHtml = preset.avatar_path
                ? `<img src="${this._esc(preset.avatar_path)}" class="npc-qs-avatar" alt="" />`
                : `<div class="npc-qs-avatar npc-qs-avatar--placeholder"></div>`;

            item.innerHTML = `
        ${avatarHtml}
        <div class="npc-qs-item-text">
          <span class="npc-qs-item-author">${this._esc(authorName)}</span>
          ${showSubname ? `<span class="npc-qs-item-name">${this._esc(presetName)}</span>` : ''}
        </div>
        <span class="npc-qs-color-dot" style="background:${dotColor}"></span>
        <button type="button" class="npc-qs-pin-btn" data-preset-id="${preset.id}" title="${isPinned ? 'Unpin' : 'Pin'}">${isPinned ? '★' : '☆'}</button>
      `;

            item.addEventListener('click', (e) => {
                if (e.target.closest('.npc-qs-pin-btn')) return;
                this._select(preset.id);
            });

            item.querySelector('.npc-qs-pin-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                this._togglePin(preset.id);
            });

            listEl.appendChild(item);
        });
    },

    _moveFocus(dir) {
        const len = this._filteredItems.length;
        if (len === 0) return;
        if (this._focusedIdx === -1 && dir === -1) {
            this._focusedIdx = len - 1;
        } else {
            this._focusedIdx = (this._focusedIdx + dir + len) % len;
        }
        this._render();
        const focused = this._modal.querySelector('.npc-qs-item--focused');
        if (focused) focused.scrollIntoView({ block: 'nearest' });
    },

    _selectFocused() {
        if (this._focusedIdx >= 0 && this._filteredItems[this._focusedIdx]) {
            this._select(this._filteredItems[this._focusedIdx].id);
        }
    },

    _select(id) {
        this.pushEvent('load_preset', { preset_id: String(id) });
        this._close();
    },

    _togglePin(id) {
        const idx = this._pins.indexOf(id);
        if (idx >= 0) {
            this._pins.splice(idx, 1);
        } else {
            this._pins.push(id);
        }
        this._savePins();
        this._render();
    },

    _esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
};

Hooks.TagFilterInput = {
    mounted() {
        this.allTags = JSON.parse(this.el.dataset.allTags || "[]");
        this.datalist = document.getElementById(this.el.getAttribute("list"));
        this._onInput = () => this._updateOptions();
        this.el.addEventListener("input", this._onInput);
    },
    updated() {
        this.allTags = JSON.parse(this.el.dataset.allTags || "[]");
        this._updateOptions();
    },
    destroyed() {
        this.el.removeEventListener("input", this._onInput);
    },
    _updateOptions() {
        const value = this.el.value;
        const parts = value.split(",");
        const completedParts = parts.slice(0, -1).map(t => t.trim()).filter(t => t !== "");
        const currentToken = parts[parts.length - 1].trim().toLowerCase();
        const prefix = completedParts.length > 0 ? completedParts.join(", ") + ", " : "";
        const selectedLower = new Set(completedParts.map(t => t.toLowerCase()));

        const matches = this.allTags.filter(tag => {
            const tl = tag.toLowerCase();
            return tl.includes(currentToken) && !selectedLower.has(tl);
        });

        while (this.datalist.firstChild) this.datalist.removeChild(this.datalist.firstChild);
        matches.forEach(tag => {
            const opt = document.createElement("option");
            opt.value = prefix + tag;
            this.datalist.appendChild(opt);
        });
    }
};

let csrfToken = document.querySelector("meta[name='csrf-token']").getAttribute("content")
let liveSocket = new LiveSocket("/live", Socket, {
    dom: {
        onBeforeElUpdated(from, to) {
            if (from._x_dataStack) { window.Alpine.clone(from, to) }

            // If the tooltip content changed, destroy the old Tippy instance
            // so Alpine Tooltip creates a fresh one with the correct content.
            if (from._tippy && from.getAttribute('x-tooltip.raw') !== to.getAttribute('x-tooltip.raw')) {
                from._tippy.destroy();
            }
        },
        onNodeAdded(node) {
            // Initialize Alpine on newly added nodes
            if (window.Alpine && node.nodeType === 1) {
                window.Alpine.initTree(node);
            }
        }
    },
    params: { _csrf_token: csrfToken },
    hooks: Hooks
})

// Show progress bar on live navigation and form submits
topbar.config({ barColors: { 0: "#29d" }, shadowColor: "rgba(0, 0, 0, .3)" })
window.addEventListener("phx:page-loading-start", info => topbar.show())
window.addEventListener("phx:page-loading-stop", info => topbar.hide())

// connect if there are any LiveViews on the page
liveSocket.connect()

// expose liveSocket on window for web console debug logs and latency simulation:
liveSocket.enableDebug()
// >> liveSocket.enableLatencySim(1000)  // enabled for duration of browser session
// >> liveSocket.disableLatencySim()
window.liveSocket = liveSocket