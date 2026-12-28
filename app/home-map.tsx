export function HomeMap() {
  return (
    <section
      id="location"
      className="home-section home-map"
      data-node-id="31429:20720"
    >
      <div className="home-map-heading">
        <h2>
          Sala - Tâm điểm kết nối
          <br />
          TOD tại Thủ Thiêm
        </h2>
        <p>
          Là tâm điểm tài chính - văn hóa mới, Thủ Thiêm đang bứt phá mạnh mẽ
          nhờ hạ tầng chiến lược và mạng lưới Metro TOD. Trong bức tranh đó, Khu
          đô thị Sala dần hoàn thiện hệ sinh thái đa kết nối, thiết lập chuẩn
          mực phát triển bền vững cho toàn khu vực.
        </p>
      </div>
      <div className="home-map-frame">
        <iframe
          className="home-map-canvas"
          src="/masterplan/masterplan.html?embed=homepage&v=wheel-zoom"
          title="Bản đồ Masterplan SALA"
          loading="lazy"
          allowFullScreen
        />
      </div>
    </section>
  );
}
