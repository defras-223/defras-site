(() => {
  const lightbox = document.getElementById("lightbox");
  const image = document.getElementById("lightboxImg");
  const caption = document.getElementById("lightboxCaption");

  if (!lightbox || !image || !caption) {
    console.error("Не найдены элементы окна просмотра.");
    return;
  }

  // Дополнительные элементы для видео и выбора качества.
  const video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.style.cssText = [
    "display:none",
    "max-width:100%",
    "max-height:68vh",
    "margin:0 auto 12px",
    "border:3px solid #0a0a0a",
    "background:#0a0a0a"
  ].join(";");

  const controls = document.createElement("div");
  controls.style.cssText = "display:none;margin:8px 0;font-weight:bold;";

  const label = document.createElement("label");
  label.textContent = "Quality: ";

  const qualitySelect = document.createElement("select");
  qualitySelect.setAttribute("aria-label", "Video quality");
  qualitySelect.style.cssText =
    "font:inherit;padding:4px;border:2px solid #0a0a0a;";

  label.appendChild(qualitySelect);
  controls.appendChild(label);

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.textContent = "× Close";
  closeButton.style.cssText =
    "font:inherit;font-weight:bold;cursor:pointer;" +
    "padding:4px 10px;margin-top:10px;" +
    "border:2px solid #0a0a0a;background:#cf1717;color:#fff;";

  image.insertAdjacentElement("afterend", video);
  video.insertAdjacentElement("afterend", controls);
  caption.insertAdjacentElement("afterend", closeButton);

  let requestId = 0;

  function path(value) {
    if (!value) return "";
    if (/^(https?:)?\/\//i.test(value) || value.startsWith("/")) {
      return value;
    }
    return "/" + value;
  }

  function stopVideo() {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.style.display = "none";
    controls.style.display = "none";
    qualitySelect.replaceChildren();
    qualitySelect.onchange = null;
  }

  function closeViewer() {
    requestId++;
    stopVideo();
    image.removeAttribute("src");
    image.style.display = "none";
    lightbox.classList.remove("open");
  }

  closeButton.addEventListener("click", closeViewer);

  // В исходной странице нажатие на фон уже закрывает окно.
  // Здесь дополнительно останавливаем воспроизведение.
  lightbox.addEventListener("click", event => {
    if (event.target === lightbox) closeViewer();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && lightbox.classList.contains("open")) {
      closeViewer();
    }
  });

  function openImage(item) {
    const currentRequest = ++requestId;
    const original = path(item.qualities?.original || item.src);
    const preview = path(item.thumb || item.qualities?.["480"] || item.src);

    stopVideo();
    image.style.display = "block";
    image.alt = item.title || "Artwork";
    image.src = preview;

    caption.textContent = "DEFrAS Archive — " + (item.title || "Untitled");
    lightbox.classList.add("open");

    if (!original || original === preview) return;

    // Пока оригинал загружается, показываем уменьшенную версию.
    const fullImage = new Image();

    fullImage.onload = () => {
      if (
        currentRequest === requestId &&
        lightbox.classList.contains("open")
      ) {
        image.src = original;
      }
    };

    fullImage.onerror = () => {
      if (currentRequest === requestId) {
        caption.textContent =
          "DEFrAS Archive — " + (item.title || "Untitled") +
          " (original unavailable)";
      }
    };

    fullImage.src = original;
  }

  function openVideo(item) {
    requestId++;
    stopVideo();

    image.removeAttribute("src");
    image.style.display = "none";

    caption.textContent = "DEFrAS Archive — " + (item.title || "Untitled");

    const qualities = item.qualities || {};
    const available = [];

    if (qualities["480"]) {
      available.push(["480", qualities["480"]]);
    }

    if (qualities["1080"]) {
      available.push(["1080", qualities["1080"]]);
    }

    // Резервный вариант для записи только с src.
    if (!available.length && item.src) {
      available.push(["Source", item.src]);
    }

    if (!available.length) {
      caption.textContent += " (video unavailable)";
      lightbox.classList.add("open");
      return;
    }

    for (const [name, url] of available) {
      const option = document.createElement("option");
      option.value = path(url);
      option.textContent = name;
      qualitySelect.appendChild(option);
    }

    controls.style.display = available.length > 1 ? "block" : "none";
    video.style.display = "block";
    video.loop = item.convertedFromGif === true;
    video.poster = path(item.thumb);
    video.src = qualitySelect.value;
    video.load();

    qualitySelect.onchange = () => {
      const previousTime = video.currentTime || 0;
      const wasPlaying = !video.paused;

      video.pause();
      video.src = qualitySelect.value;

      video.addEventListener("loadedmetadata", function restore() {
        if (Number.isFinite(video.duration)) {
          video.currentTime = Math.min(previousTime, video.duration);
        }

        if (wasPlaying) {
          video.play().catch(() => {
            // Браузер может потребовать повторного нажатия Play.
          });
        }
      }, { once: true });

      video.load();
    };

    lightbox.classList.add("open");
    // play() намеренно не вызываем: запуск вручную.
  }

  function openItem(item) {
    if (item.type === "video") {
      openVideo(item);
    } else {
      openImage(item);
    }
  }

  // Заменяем исходную функцию галереи.
  window.renderGallery = function () {
    const data = window.DEFRAS_ARTS || {};
    const favTag = document.getElementById("favTag");

    if (favTag && Array.isArray(data.favorites)) {
      favTag.textContent = data.favorites.length
        ? "// favorites"
        : "// favorites (soon)";
    }

    document.querySelectorAll(".art-grid[data-section]").forEach(grid => {
      grid.replaceChildren();

      const items = Array.isArray(data[grid.dataset.section])
        ? data[grid.dataset.section]
        : [];

      items.forEach(item => {
        const card = document.createElement("div");
        card.className = "art-card";
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", "Open " + (item.title || "artwork"));

        const thumbnail = document.createElement("img");
        thumbnail.src = path(item.thumb || item.src);
        thumbnail.alt = item.title || "Artwork";
        thumbnail.loading = "lazy";

        thumbnail.onerror = () => {
          thumbnail.onerror = null;
          if (item.type !== "video" && item.src) {
            thumbnail.src = path(item.src);
          }
        };

        card.appendChild(thumbnail);

        if (item.type === "video") {
          const badge = document.createElement("span");
          badge.textContent = "▶ VIDEO";
          badge.style.cssText =
            "position:absolute;right:6px;bottom:6px;" +
            "background:#0a0a0a;color:#fff;padding:4px 7px;" +
            "font-weight:bold;font-size:12px;";
          card.appendChild(badge);
        }

        card.addEventListener("click", () => openItem(item));
        card.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openItem(item);
          }
        });

        grid.appendChild(card);
      });
    });
  };

  // Если данные успели загрузиться до этого скрипта, перерисовываем сразу.
  if (window.DEFRAS_ARTS) window.renderGallery();
})();
